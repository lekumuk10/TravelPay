const MPESA_ENVIRONMENT =
    process.env.MPESA_ENVIRONMENT || "sandbox";

const MPESA_BASE_URL =
    MPESA_ENVIRONMENT === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke";


// =====================================================
// Generate M-PESA OAuth Access Token
// =====================================================

async function getAccessToken() {

    const consumerKey =
        process.env.MPESA_CONSUMER_KEY;

    const consumerSecret =
        process.env.MPESA_CONSUMER_SECRET;

    if (!consumerKey || !consumerSecret) {
        throw new Error(
            "M-PESA consumer key or consumer secret is missing"
        );
    }

    const credentials = Buffer
        .from(`${consumerKey}:${consumerSecret}`)
        .toString("base64");

    const response = await fetch(
        `${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
        {
            method: "GET",

            headers: {
                Authorization: `Basic ${credentials}`
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.errorMessage ||
            "Unable to obtain M-PESA access token"
        );
    }

    return data.access_token;
}


// =====================================================
// Generate STK Push Password
// =====================================================

function generatePassword(timestamp) {

    const shortcode =
        process.env.MPESA_SHORTCODE;

    const passkey =
        process.env.MPESA_PASSKEY;

    if (!shortcode || !passkey) {
        throw new Error(
            "M-PESA shortcode or passkey is missing"
        );
    }

    return Buffer
        .from(
            `${shortcode}${passkey}${timestamp}`
        )
        .toString("base64");
}


// =====================================================
// Generate Timestamp
// =====================================================

function generateTimestamp() {

    const now = new Date();

    const year = now.getFullYear();

    const month = String(
        now.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        now.getDate()
    ).padStart(2, "0");

    const hours = String(
        now.getHours()
    ).padStart(2, "0");

    const minutes = String(
        now.getMinutes()
    ).padStart(2, "0");

    const seconds = String(
        now.getSeconds()
    ).padStart(2, "0");

    return (
        `${year}${month}${day}` +
        `${hours}${minutes}${seconds}`
    );
}


// =====================================================
// Normalize Kenyan Phone Number
// =====================================================

function normalizePhoneNumber(phone) {

    if (!phone) {
        throw new Error(
            "Phone number is required"
        );
    }

    let number =
        String(phone).replace(/\s+/g, "");

    if (number.startsWith("+")) {
        number = number.substring(1);
    }

    if (number.startsWith("0")) {
        number =
            "254" + number.substring(1);
    }

    if (number.startsWith("7") ||
        number.startsWith("1")) {

        number = "254" + number;
    }

    if (!/^254[17]\d{8}$/.test(number)) {
        throw new Error(
            "Invalid Kenyan phone number"
        );
    }

    return number;
}


// =====================================================
// STK Push
// =====================================================

async function stkPush({
    phone,
    amount,
    accountReference,
    transactionDescription
}) {

    const accessToken =
        await getAccessToken();

    const timestamp =
        generateTimestamp();

    const password =
        generatePassword(timestamp);

    const phoneNumber =
        normalizePhoneNumber(phone);

    const shortcode =
        process.env.MPESA_SHORTCODE;

    const callbackUrl =
        process.env.MPESA_CALLBACK_URL;

    if (!callbackUrl) {
        throw new Error(
            "MPESA_CALLBACK_URL is missing"
        );
    }

    const payload = {

        BusinessShortCode:
            shortcode,

        Password:
            password,

        Timestamp:
            timestamp,

        TransactionType:
            "CustomerPayBillOnline",

        Amount:
            Math.round(Number(amount)),

        PartyA:
            phoneNumber,

        PartyB:
            shortcode,

        PhoneNumber:
            phoneNumber,

        CallBackURL:
            callbackUrl,

        AccountReference:
            accountReference,

        TransactionDesc:
            transactionDescription ||
            "TravelPay Hotel Booking"
    };


    const response = await fetch(
        `${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`,
        {
            method: "POST",

            headers: {
                Authorization:
                    `Bearer ${accessToken}`,

                "Content-Type":
                    "application/json"
            },

            body:
                JSON.stringify(payload)
        }
    );


    const data =
        await response.json();


    if (!response.ok) {

        throw new Error(
            data.errorMessage ||
            data.error ||
            "M-PESA STK Push failed"
        );
    }


    return data;
}


module.exports = {
    getAccessToken,
    stkPush,
    normalizePhoneNumber,
    generateTimestamp
};