const express = require("express");
const db = require("../db");
const mpesa = require("../services/mpesa");
const router = express.Router();

/*
    POST /api/payments/initiate

    Example:
    {
        "customer_id": 1,
        "booking_id": 1,
        "payment_method": "MPESA"
    }
*/

router.post("/initiate", async (req, res) => {
    const connection = await db.getConnection();

    try {
        const {
            customer_id,
            booking_id,
            payment_method
        } = req.body;

        // -----------------------------------------
        // 1. Validate required fields
        // -----------------------------------------

        if (!customer_id || !booking_id || !payment_method) {
            return res.status(400).json({
                success: false,
                message: "Customer, booking and payment method are required"
            });
        }

        // -----------------------------------------
        // 2. Validate payment method
        // -----------------------------------------

        const allowedMethods = [
            "MPESA",
            "CARD",
            "BANK",
            "CASH",
            "OTHER"
        ];

        if (!allowedMethods.includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method"
            });
        }

        // -----------------------------------------
        // 3. Get booking
        // -----------------------------------------

        const [bookings] = await connection.execute(
            `
            SELECT
                id,
                booking_reference,
                customer_id,
                total_customer_amount,
                currency,
                booking_status,
                payment_status
            FROM hotel_bookings
            WHERE id = ?
            LIMIT 1
            `,
            [booking_id]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // -----------------------------------------
        // 4. Verify customer owns booking
        // -----------------------------------------

        if (Number(booking.customer_id) !== Number(customer_id)) {
            return res.status(403).json({
                success: false,
                message: "Booking does not belong to this customer"
            });
        }

        // -----------------------------------------
        // 5. Validate booking status
        // -----------------------------------------

        if (booking.booking_status === "CANCELLED") {
            return res.status(400).json({
                success: false,
                message: "Cancelled bookings cannot be paid for"
            });
        }

        if (booking.booking_status === "COMPLETED") {
            return res.status(400).json({
                success: false,
                message: "This booking has already been completed"
            });
        }

        // -----------------------------------------
        // 6. Check existing successful payment
        // -----------------------------------------

        const [successfulPayments] = await connection.execute(
            `
            SELECT
                id,
                payment_reference,
                amount,
                currency,
                payment_method,
                payment_status
            FROM payments
            WHERE booking_id = ?
              AND payment_status = 'SUCCESS'
            LIMIT 1
            `,
            [booking_id]
        );

        if (successfulPayments.length > 0) {
            return res.status(400).json({
                success: false,
                message: "This booking has already been paid",
                payment: successfulPayments[0]
            });
        }

        // -----------------------------------------
        // 7. Validate amount
        // -----------------------------------------

        const amount = Number(booking.total_customer_amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking amount"
            });
        }

        // -----------------------------------------
        // 8. Generate payment reference
        // -----------------------------------------

        const paymentReference =
            `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

        // -----------------------------------------
        // 9. Start transaction
        // -----------------------------------------

        await connection.beginTransaction();

        // -----------------------------------------
        // 10. Create payment
        // -----------------------------------------

        await connection.execute(
            `
            INSERT INTO payments
            (
                payment_reference,
                customer_id,
                booking_id,
                payment_method,
                amount,
                currency,
                payment_status
            )
            VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
            `,
            [
                paymentReference,
                customer_id,
                booking_id,
                payment_method,
                amount,
                booking.currency
            ]
        );

        await connection.commit();

        // -----------------------------------------
        // 11. Return payment information
        // -----------------------------------------

        return res.status(201).json({
            success: true,
            message: "Payment initiated successfully",

            payment: {
                payment_reference: paymentReference,
                booking_id: booking.id,
                booking_reference: booking.booking_reference,
                amount: amount,
                currency: booking.currency,
                payment_method: payment_method,
                payment_status: "PENDING"
            }
        });

    } catch (error) {

        await connection.rollback();

        console.error("PAYMENT INITIATION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to initiate payment",
            error: error.message
        });

    } finally {
        connection.release();
    }
});

/*
    POST /api/payments/complete

    Test payment completion endpoint.

    Example:
    {
        "payment_reference": "PAY-1787646674993-5713",
        "external_reference": "TEST-MPESA-001"
    }
*/

router.post("/complete", async (req, res) => {
    const connection = await db.getConnection();

    try {

        const {
            payment_reference,
            external_reference
        } = req.body;

        // -----------------------------------------
        // 1. Validate required fields
        // -----------------------------------------

        if (!payment_reference) {
            return res.status(400).json({
                success: false,
                message: "Payment reference is required"
            });
        }

        // -----------------------------------------
        // 2. Find payment
        // -----------------------------------------

        const [payments] = await connection.execute(
            `
            SELECT
                id,
                payment_reference,
                customer_id,
                booking_id,
                amount,
                currency,
                payment_status
            FROM payments
            WHERE payment_reference = ?
            LIMIT 1
            `,
            [payment_reference]
        );

        if (payments.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        // -----------------------------------------
        // 3. Check current payment status
        // -----------------------------------------

        if (payment.payment_status === "SUCCESS") {
            return res.status(400).json({
                success: false,
                message: "Payment has already been completed"
            });
        }

        // -----------------------------------------
        // 4. Start transaction
        // -----------------------------------------

        await connection.beginTransaction();

        // -----------------------------------------
        // 5. Mark payment as SUCCESS
        // -----------------------------------------

        await connection.execute(
            `
            UPDATE payments
            SET
                payment_status = 'SUCCESS',
                external_reference = ?,
                payment_date = NOW()
            WHERE id = ?
            `,
            [
                external_reference || null,
                payment.id
            ]
        );

        // -----------------------------------------
        // 6. Update booking payment status
        // -----------------------------------------

        await connection.execute(
            `
            UPDATE hotel_bookings
            SET
                payment_status = 'PAID',
                booking_status = 'CONFIRMED'
            WHERE id = ?
            `,
            [payment.booking_id]
        );

        // -----------------------------------------
        // 7. Commit transaction
        // -----------------------------------------

        await connection.commit();

        // -----------------------------------------
        // 8. Return confirmation
        // -----------------------------------------

        return res.json({
            success: true,
            message: "Payment completed successfully",

            payment: {
                payment_reference: payment.payment_reference,
                external_reference:
                    external_reference || null,
                amount: payment.amount,
                currency: payment.currency,
                payment_status: "SUCCESS"
            },

            booking: {
                booking_id: payment.booking_id,
                payment_status: "PAID",
                booking_status: "CONFIRMED"
            }
        });

    } catch (error) {

        await connection.rollback();

        console.error("PAYMENT COMPLETION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to complete payment",
            error: error.message
        });

    } finally {

        connection.release();

    }
});

/*
    POST /api/payments/mpesa/stkpush

    Example:

    {
        "customer_id": 1,
        "booking_id": 1,
        "phone": "0712345678"
    }
*/

router.post("/mpesa/stkpush", async (req, res) => {

    const connection =
        await db.getConnection();

    try {

        const {
            customer_id,
            booking_id,
            phone
        } = req.body;


        // -----------------------------------------
        // 1. Validate request
        // -----------------------------------------

        if (
            !customer_id ||
            !booking_id ||
            !phone
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Customer, booking and phone number are required"
            });
        }


        // -----------------------------------------
        // 2. Get booking
        // -----------------------------------------

        const [bookings] =
            await connection.execute(
                `
                SELECT
                    id,
                    booking_reference,
                    customer_id,
                    total_customer_amount,
                    currency,
                    booking_status,
                    payment_status
                FROM hotel_bookings
                WHERE id = ?
                LIMIT 1
                `,
                [booking_id]
            );


        if (bookings.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }


        const booking =
            bookings[0];


        // -----------------------------------------
        // 3. Verify customer
        // -----------------------------------------

        if (
            Number(booking.customer_id) !==
            Number(customer_id)
        ) {

            return res.status(403).json({
                success: false,
                message:
                    "Booking does not belong to this customer"
            });
        }


        // -----------------------------------------
        // 4. Check booking status
        // -----------------------------------------

        if (
            booking.booking_status ===
            "CANCELLED"
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Cancelled bookings cannot be paid"
            });
        }


        if (
            booking.payment_status ===
            "PAID"
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "This booking has already been paid"
            });
        }


        // -----------------------------------------
        // 5. Amount
        // -----------------------------------------

        const amount =
            Number(
                booking.total_customer_amount
            );


        if (
            !Number.isFinite(amount) ||
            amount <= 0
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Invalid booking amount"
            });
        }


        // -----------------------------------------
        // 6. Create payment record
        // -----------------------------------------

        const paymentReference =
            `PAY-${Date.now()}-${Math.floor(
                1000 + Math.random() * 9000
            )}`;


        await connection.beginTransaction();


        const [paymentResult] =
            await connection.execute(
                `
                INSERT INTO payments
                (
                    payment_reference,
                    customer_id,
                    booking_id,
                    payment_method,
                    amount,
                    currency,
                    payment_status
                )
                VALUES (?, ?, ?, 'MPESA', ?, ?, 'PENDING')
                `,
                [
                    paymentReference,
                    customer_id,
                    booking_id,
                    amount,
                    booking.currency
                ]
            );


        const paymentId =
            paymentResult.insertId;


        // -----------------------------------------
        // 7. Commit payment creation
        // -----------------------------------------

        await connection.commit();


        // -----------------------------------------
        // 8. Send STK Push
        // -----------------------------------------

        let stkResponse;

        try {

            stkResponse =
                await mpesa.stkPush({

                    phone,

                    amount,

                    accountReference:
                        booking.booking_reference,

                    transactionDescription:
                        "TravelPay Hotel Booking"
                });

        } catch (mpesaError) {

            console.error(
                "MPESA STK ERROR:",
                mpesaError
            );


            await connection.execute(
                `
                UPDATE payments
                SET
                    payment_status = 'FAILED',
                    notes = ?
                WHERE id = ?
                `,
                [
                    mpesaError.message,
                    paymentId
                ]
            );


            return res.status(502).json({
                success: false,
                message:
                    "Unable to initiate M-PESA payment",
                error:
                    mpesaError.message
            });
        }


        // -----------------------------------------
        // 9. Save CheckoutRequestID
        // -----------------------------------------

        await connection.execute(
            `
            UPDATE payments
            SET
                external_reference = ?,
                notes = ?
            WHERE id = ?
            `,
            [
                stkResponse.CheckoutRequestID || null,

                JSON.stringify({
                    merchant_request_id:
                        stkResponse.MerchantRequestID ||
                        null
                }),

                paymentId
            ]
        );


        // -----------------------------------------
        // 10. Return response
        // -----------------------------------------

        return res.status(201).json({

            success: true,

            message:
                "M-PESA payment request sent",

            payment: {

                payment_id:
                    paymentId,

                payment_reference:
                    paymentReference,

                booking_reference:
                    booking.booking_reference,

                amount,

                currency:
                    booking.currency,

                payment_method:
                    "MPESA",

                payment_status:
                    "PENDING"
            },

            mpesa: {

                merchant_request_id:
                    stkResponse.MerchantRequestID ||
                    null,

                checkout_request_id:
                    stkResponse.CheckoutRequestID ||
                    null,

                response_code:
                    stkResponse.ResponseCode ||
                    null,

                response_description:
                    stkResponse.ResponseDescription ||
                    null,

                customer_message:
                    stkResponse.CustomerMessage ||
                    null
            }

        });

    } catch (error) {

        try {
            await connection.rollback();
        } catch (_) {}

        console.error(
            "MPESA PAYMENT ERROR:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to process M-PESA payment",
            error:
                error.message
        });

    } finally {

        connection.release();

    }
});

/*
    POST /api/payments/mpesa/callback

    Receives M-PESA STK Push callback.
*/

// =====================================================
// M-PESA STK PUSH CALLBACK
// =====================================================

router.post("/mpesa/callback", async (req, res) => {

    console.log(
        "M-PESA CALLBACK:",
        JSON.stringify(req.body, null, 2)
    );

    const connection = await db.getConnection();

    try {

        // -------------------------------------------------
        // 1. Get STK callback data
        // -------------------------------------------------

        const stkCallback =
            req.body?.Body?.stkCallback;

        if (!stkCallback) {

            console.error("Invalid M-PESA callback");

            return res.json({
                ResultCode: 0,
                ResultDesc: "Accepted"
            });
        }

        const {
            CheckoutRequestID,
            ResultCode,
            ResultDesc
        } = stkCallback;


        // -------------------------------------------------
        // 2. Find the payment
        // -------------------------------------------------

        const [payments] = await connection.execute(
            `
            SELECT
                id,
                booking_id,
                customer_id,
                amount,
                payment_status
            FROM payments
            WHERE external_reference = ?
            LIMIT 1
            `,
            [CheckoutRequestID]
        );


        if (payments.length === 0) {

            console.error(
                "Payment not found for CheckoutRequestID:",
                CheckoutRequestID
            );

            return res.json({
                ResultCode: 0,
                ResultDesc: "Accepted"
            });
        }


        const payment = payments[0];


        // -------------------------------------------------
        // 3. Prevent duplicate callback processing
        // -------------------------------------------------

        if (payment.payment_status === "SUCCESS") {

            console.log(
                "Payment already processed:",
                CheckoutRequestID
            );

            return res.json({
                ResultCode: 0,
                ResultDesc: "Accepted"
            });
        }


        await connection.beginTransaction();


        // -------------------------------------------------
        // 4. Handle successful payment
        // -------------------------------------------------

        if (Number(ResultCode) === 0) {

            let mpesaReceipt = null;
            let transactionDate = null;
            let phoneNumber = null;

            const metadata =
                stkCallback.CallbackMetadata?.Item || [];


            for (const item of metadata) {

                if (item.Name === "MpesaReceiptNumber") {
                    mpesaReceipt = item.Value;
                }

                if (item.Name === "TransactionDate") {
                    transactionDate = item.Value;
                }

                if (item.Name === "PhoneNumber") {
                    phoneNumber = item.Value;
                }
            }


            // -------------------------------------------------
            // Update payment
            // -------------------------------------------------

            await connection.execute(
                `
                UPDATE payments
                SET
                    payment_status = 'SUCCESS',
                    external_reference = ?,
                    payment_date = NOW(),
                    notes = ?
                WHERE id = ?
                `,
                [
                    mpesaReceipt || CheckoutRequestID,
                    `M-PESA payment successful. ${ResultDesc}`,
                    payment.id
                ]
            );


            // -------------------------------------------------
            // Update booking
            // -------------------------------------------------

            await connection.execute(
                `
                UPDATE hotel_bookings
                SET
                    payment_status = 'PAID',
                    booking_status = 'CONFIRMED'
                WHERE id = ?
                `,
                [payment.booking_id]
            );


            await connection.commit();


            console.log(
                "M-PESA PAYMENT SUCCESS:",
                {
                    payment_id: payment.id,
                    booking_id: payment.booking_id,
                    receipt: mpesaReceipt,
                    phone: phoneNumber,
                    transaction_date: transactionDate
                }
            );

        }


        // -------------------------------------------------
        // 5. Handle failed / cancelled payment
        // -------------------------------------------------

        else {

            await connection.execute(
                `
                UPDATE payments
                SET
                    payment_status = 'FAILED',
                    notes = ?
                WHERE id = ?
                `,
                [
                    `M-PESA payment failed. ResultCode: ${ResultCode}. ${ResultDesc}`,
                    payment.id
                ]
            );


            await connection.commit();


            console.log(
                "M-PESA PAYMENT FAILED:",
                {
                    payment_id: payment.id,
                    booking_id: payment.booking_id,
                    result_code: ResultCode,
                    result_description: ResultDesc
                }
            );
        }


        // -------------------------------------------------
        // 6. Acknowledge callback
        // -------------------------------------------------

        return res.json({
            ResultCode: 0,
            ResultDesc: "Accepted"
        });


    } catch (error) {

        try {
            await connection.rollback();
        } catch (_) {}


        console.error(
            "M-PESA CALLBACK ERROR:",
            error
        );


        // Important:
        // Always acknowledge the callback to avoid
        // unnecessary callback retries.

        return res.json({
            ResultCode: 0,
            ResultDesc: "Accepted"
        });


    } finally {

        connection.release();

    }

});

module.exports = router;

