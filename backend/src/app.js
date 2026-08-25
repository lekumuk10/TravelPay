const express = require("express");
const db = require("./config/database");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const hotelRoutes = require("./routes/hotels");
const paymentsRoutes = require("./routes/payments");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/hotels", hotelRoutes);
app.use("/api/payments", paymentsRoutes);
app.get("/", (req, res) => {
    res.json({
        message: "TravelPay Kenya API is running",
        version: "1.0.0"
    });
});

const PORT = process.env.PORT || 5000;

app.get("/api/health/db", async (req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT 1 AS database_connection"
        );

        res.json({
            success: true,
            message: "TravelPay database connection is working",
            result: rows
        });

    } catch (error) {
        console.error("Database connection error:", error);

        res.status(500).json({
            success: false,
            message: "TravelPay database connection failed"
        });
    }
});

app.listen(PORT, () => {
    console.log(`TravelPay API running on port ${PORT}`);
});