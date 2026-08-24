const express = require("express");
const db = require("../config/database");

const router = express.Router();

/*
    GET /api/hotels/search

    Example:
    /api/hotels/search?destination=Nairobi&check_in=2026-09-01&check_out=2026-09-03&guests=2
*/

router.get("/search", async (req, res) => {
    try {

        const {
            destination,
            check_in,
            check_out,
            guests
        } = req.query;

        // Validate required fields
        if (!destination || !check_in || !check_out) {
            return res.status(400).json({
                success: false,
                message: "Destination, check-in and check-out are required"
            });
        }

        // Validate dates
        if (check_out <= check_in) {
            return res.status(400).json({
                success: false,
                message: "Check-out date must be after check-in date"
            });
        }

        const guestCount = parseInt(guests) || 1;

        /*
            Search hotels by destination.

            We currently return hotels based on the destination.
            Availability and room inventory will be connected next.
        */

        const [hotels] = await db.execute(
    `
     SELECT
    id,
    hotel_name AS name,
    description,
    city,
    country,
    address,
    price_per_night,
    image_url,
    status
  FROM hotels
  WHERE
    city LIKE ?
    OR country LIKE ?
    OR hotel_name LIKE ?
  ORDER BY hotel_name ASC
  `,
  [
    `%${destination}%`,
    `%${destination}%`,
    `%${destination}%`
    ]
);

        return res.json({
            success: true,
            search: {
                destination,
                check_in,
                check_out,
                guests: guestCount
            },
            count: hotels.length,
            hotels
        });

    } catch (error) {
  console.error("HOTEL SEARCH ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "Unable to search hotels",
    error: error.message
  });
}
});

/*
    POST /api/hotels/book

    Creates a hotel booking.

    Example body:
    {
        "customer_id": 1,
        "hotel_id": 1,
        "room_id": 1,
        "check_in": "2026-09-01",
        "check_out": "2026-09-02",
        "guests": 2,
        "special_requests": ""
    }
*/

router.post("/book", async (req, res) => {
    const connection = await db.getConnection();

    try {
        const {
            customer_id,
            hotel_id,
            room_id,
            check_in,
            check_out,
            guests,
            special_requests
        } = req.body;

        // -----------------------------------------
        // 1. Validate required fields
        // -----------------------------------------

        if (
            !customer_id ||
            !hotel_id ||
            !room_id ||
            !check_in ||
            !check_out
        ) {
            return res.status(400).json({
                success: false,
                message: "Customer, hotel, room, check-in and check-out are required"
            });
        }

        // -----------------------------------------
        // 2. Validate dates
        // -----------------------------------------

        if (check_out <= check_in) {
            return res.status(400).json({
                success: false,
                message: "Check-out date must be after check-in date"
            });
        }

        const guestCount = parseInt(guests) || 1;

        if (guestCount < 1) {
            return res.status(400).json({
                success: false,
                message: "At least one guest is required"
            });
        }

        // -----------------------------------------
        // 3. Start database transaction
        // -----------------------------------------

        await connection.beginTransaction();

        // -----------------------------------------
        // 4. Verify customer
        // -----------------------------------------

        const [customers] = await connection.execute(
            `
            SELECT
                id,
                first_name,
                last_name,
                email,
                phone,
                status,
                verification_status
            FROM customers
            WHERE id = ?
            LIMIT 1
            `,
            [customer_id]
        );

        if (customers.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Customer not found"
            });
        }

        const customer = customers[0];

        if (customer.status !== "ACTIVE") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Customer account is not active"
            });
        }

        // -----------------------------------------
        // 5. Verify hotel
        // -----------------------------------------

        const [hotels] = await connection.execute(
            `
            SELECT
                id,
                hotel_name,
                city,
                country,
                address,
                status
            FROM hotels
            WHERE id = ?
            LIMIT 1
            `,
            [hotel_id]
        );

        if (hotels.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Hotel not found"
            });
        }

        const hotel = hotels[0];

        if (hotel.status !== "ACTIVE") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Hotel is not currently available"
            });
        }

        // -----------------------------------------
        // 6. Get room and lock the row
        // -----------------------------------------

        const [rooms] = await connection.execute(
            `
            SELECT
                id,
                hotel_id,
                room_name,
                description,
                max_guests,
                price_per_night,
                currency,
                available_rooms,
                status
            FROM hotel_rooms
            WHERE id = ?
              AND hotel_id = ?
            FOR UPDATE
            `,
            [room_id, hotel_id]
        );

        if (rooms.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Room not found for this hotel"
            });
        }

        const room = rooms[0];

        // -----------------------------------------
        // 7. Check room status
        // -----------------------------------------

        if (room.status !== "AVAILABLE") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Selected room is not available"
            });
        }

        // -----------------------------------------
        // 8. Check guest capacity
        // -----------------------------------------

        if (guestCount > room.max_guests) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: `This room allows a maximum of ${room.max_guests} guests`
            });
        }

        // -----------------------------------------
        // 9. Check inventory
        // -----------------------------------------

        if (room.available_rooms <= 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "No rooms currently available"
            });
        }

        // -----------------------------------------
        // 10. Calculate number of nights
        // -----------------------------------------

        const checkInDate = new Date(`${check_in}T00:00:00`);
        const checkOutDate = new Date(`${check_out}T00:00:00`);

        const millisecondsPerDay = 1000 * 60 * 60 * 24;

        const nights = Math.ceil(
            (checkOutDate - checkInDate) / millisecondsPerDay
        );

        if (nights <= 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Invalid stay duration"
            });
        }

        // -----------------------------------------
        // 11. Calculate price
        // -----------------------------------------

        const roomPricePerNight = Number(room.price_per_night);

        const totalHotelCost = roomPricePerNight * nights;

        // TravelPay fee currently set to zero.
        // We can configure the actual fee later.
        const travelpayFee = 0;

        const totalCustomerAmount =
            totalHotelCost + travelpayFee;

        // -----------------------------------------
        // 12. Generate booking reference
        // -----------------------------------------

        const bookingReference =
            "TP-" +
            new Date().toISOString().slice(0, 10).replace(/-/g, "") +
            "-" +
            Math.random().toString(36).substring(2, 8).toUpperCase();

        // -----------------------------------------
        // 13. Insert booking
        // -----------------------------------------

        const [bookingResult] = await connection.execute(
            `
            INSERT INTO hotel_bookings
            (
                booking_reference,
                customer_id,
                hotel_id,
                room_id,
                check_in_date,
                check_out_date,
                guests,
                nights,
                room_price_per_night,
                total_hotel_cost,
                travelpay_fee,
                total_customer_amount,
                currency,
                booking_status,
                payment_status,
                special_requests
            )
            VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?)
            `,
            [
                bookingReference,
                customer_id,
                hotel_id,
                room_id,
                check_in,
                check_out,
                guestCount,
                nights,
                roomPricePerNight,
                totalHotelCost,
                travelpayFee,
                totalCustomerAmount,
                room.currency,
                special_requests || null
            ]
        );

        // -----------------------------------------
        // 14. Reduce available room inventory
        // -----------------------------------------

        await connection.execute(
            `
            UPDATE hotel_rooms
            SET available_rooms = available_rooms - 1
            WHERE id = ?
              AND available_rooms > 0
            `,
            [room_id]
        );

        // -----------------------------------------
        // 15. Commit transaction
        // -----------------------------------------

        await connection.commit();

        // -----------------------------------------
        // 16. Return booking confirmation
        // -----------------------------------------

        return res.status(201).json({
            success: true,
            message: "Booking created successfully",

            booking: {
                id: bookingResult.insertId,
                booking_reference: bookingReference,

                customer: {
                    id: customer.id,
                    first_name: customer.first_name,
                    last_name: customer.last_name,
                    email: customer.email,
                    phone: customer.phone
                },

                hotel: {
                    id: hotel.id,
                    name: hotel.hotel_name,
                    city: hotel.city,
                    country: hotel.country,
                    address: hotel.address
                },

                room: {
                    id: room.id,
                    name: room.room_name,
                    max_guests: room.max_guests,
                    price_per_night: roomPricePerNight,
                    currency: room.currency
                },

                stay: {
                    check_in,
                    check_out,
                    guests: guestCount,
                    nights
                },

                pricing: {
                    room_price_per_night: roomPricePerNight,
                    total_hotel_cost: totalHotelCost,
                    travelpay_fee: travelpayFee,
                    total_customer_amount: totalCustomerAmount,
                    currency: room.currency
                },

                booking_status: "PENDING",
                payment_status: "UNPAID"
            }
        });

    } catch (error) {

        // -----------------------------------------
        // Rollback if something fails
        // -----------------------------------------

        try {
            await connection.rollback();
        } catch (rollbackError) {
            console.error("ROLLBACK ERROR:", rollbackError);
        }

        console.error("HOTEL BOOKING ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create booking",
            error: error.message
        });

    } finally {

        connection.release();

    }
});

// POST /api/hotels/book
router.post("/book", async (req, res) => {
    const connection = await db.getConnection();

    try {
        const {
            customer_id,
            hotel_id,
            room_id,
            check_in_date,
            check_out_date,
            guests,
            special_requests
        } = req.body;

        // Validate required fields
        if (
            !customer_id ||
            !hotel_id ||
            !check_in_date ||
            !check_out_date ||
            !guests
        ) {
            return res.status(400).json({
                success: false,
                message: "Missing required booking information"
            });
        }

        // Validate dates
        if (check_out_date <= check_in_date) {
            return res.status(400).json({
                success: false,
                message: "Check-out date must be after check-in date"
            });
        }

        const guestCount = parseInt(guests) || 1;

        // Calculate number of nights
        const checkIn = new Date(check_in_date);
        const checkOut = new Date(check_out_date);

        const nights = Math.ceil(
            (checkOut - checkIn) / (1000 * 60 * 60 * 24)
        );

        if (nights <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid number of nights"
            });
        }

        await connection.beginTransaction();

        // Confirm customer exists
        const [customers] = await connection.execute(
            `
            SELECT id
            FROM customers
            WHERE id = ?
            LIMIT 1
            `,
            [customer_id]
        );

        if (customers.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Customer not found"
            });
        }

        // Get hotel
        const [hotels] = await connection.execute(
            `
            SELECT
                id,
                hotel_name,
                city,
                country
            FROM hotels
            WHERE id = ?
            LIMIT 1
            `,
            [hotel_id]
        );

        if (hotels.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Hotel not found"
            });
        }

        // Find room
        let rooms;

        if (room_id) {
            [rooms] = await connection.execute(
                `
                SELECT
                    id,
                    hotel_id,
                    room_name,
                    max_guests,
                    price_per_night,
                    currency,
                    available_rooms,
                    status
                FROM hotel_rooms
                WHERE id = ?
                  AND hotel_id = ?
                LIMIT 1
                `,
                [room_id, hotel_id]
            );
        } else {
            // Temporary default:
            // use the first available room for this hotel
            [rooms] = await connection.execute(
                `
                SELECT
                    id,
                    hotel_id,
                    room_name,
                    max_guests,
                    price_per_night,
                    currency,
                    available_rooms,
                    status
                FROM hotel_rooms
                WHERE hotel_id = ?
                  AND available_rooms > 0
                  AND status = 'AVAILABLE'
                  AND max_guests >= ?
                ORDER BY price_per_night ASC
                LIMIT 1
                `,
                [hotel_id, guestCount]
            );
        }

        if (rooms.length === 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "No available room found for this booking"
            });
        }

        const room = rooms[0];

        // Check room capacity
        if (guestCount > room.max_guests) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: `This room can accommodate a maximum of ${room.max_guests} guests`
            });
        }

        // Check availability
        if (room.available_rooms <= 0 || room.status !== "AVAILABLE") {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Selected room is not available"
            });
        }

        const roomPricePerNight = Number(room.price_per_night);

        const totalHotelCost = roomPricePerNight * nights;

        // TravelPay fee — currently 0.
        // We can configure this later.
        const travelpayFee = 0;

        const totalCustomerAmount =
            totalHotelCost + travelpayFee;

        // Generate booking reference
        const bookingReference =
            "TP-" +
            Date.now().toString().slice(-8) +
            Math.floor(100 + Math.random() * 900);

        // Create booking
        const [bookingResult] = await connection.execute(
            `
            INSERT INTO hotel_bookings (
                booking_reference,
                customer_id,
                hotel_id,
                room_id,
                check_in_date,
                check_out_date,
                guests,
                nights,
                room_price_per_night,
                total_hotel_cost,
                travelpay_fee,
                total_customer_amount,
                currency,
                booking_status,
                payment_status,
                special_requests
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?)
            `,
            [
                bookingReference,
                customer_id,
                hotel_id,
                room.id,
                check_in_date,
                check_out_date,
                guestCount,
                nights,
                roomPricePerNight,
                totalHotelCost,
                travelpayFee,
                totalCustomerAmount,
                room.currency || "KES",
                special_requests || null
            ]
        );

        // Reduce room inventory
        await connection.execute(
            `
            UPDATE hotel_rooms
            SET available_rooms = available_rooms - 1
            WHERE id = ?
              AND available_rooms > 0
            `,
            [room.id]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Booking created successfully",

            booking: {
                id: bookingResult.insertId,
                booking_reference: bookingReference,

                customer_id,

                hotel: {
                    id: hotel.id,
                    name: hotel.hotel_name,
                    city: hotel.city,
                    country: hotel.country
                },

                room: {
                    id: room.id,
                    name: room.room_name
                },

                check_in_date,
                check_out_date,
                guests: guestCount,
                nights,

                room_price_per_night: roomPricePerNight,
                total_hotel_cost: totalHotelCost,
                travelpay_fee: travelpayFee,
                total_customer_amount: totalCustomerAmount,

                currency: room.currency || "KES",

                booking_status: "PENDING",
                payment_status: "UNPAID"
            }
        });

    } catch (error) {

        await connection.rollback();

        console.error("HOTEL BOOKING ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create booking",
            error: error.message
        });

    } finally {
        connection.release();
    }
});

module.exports = router;