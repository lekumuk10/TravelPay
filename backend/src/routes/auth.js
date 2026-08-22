const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const db = require("../config/database");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| REGISTER
|--------------------------------------------------------------------------
| POST /api/auth/register
|--------------------------------------------------------------------------
*/
router.post("/register", async (req, res) => {
    try {
        const {
            first_name,
            last_name,
            email,
            phone,
            password
        } = req.body;

        // Validate required fields
        if (!first_name || !last_name || !phone || !password) {
            return res.status(400).json({
                success: false,
                message: "First name, last name, phone and password are required"
            });
        }

        // Validate password
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        // Check if phone or email already exists
        const [existing] = await db.execute(
            `SELECT id
             FROM customers
             WHERE phone = ?
                OR (email IS NOT NULL AND email = ?)
             LIMIT 1`,
            [phone, email || null]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "A customer with this phone or email already exists"
            });
        }

        // Hash password
        const password_hash = await bcrypt.hash(password, 12);

        // Create customer
        const [result] = await db.execute(
            `INSERT INTO customers
            (
                first_name,
                last_name,
                email,
                phone,
                password_hash,
                status,
                verification_status
            )
            VALUES (?, ?, ?, ?, ?, 'ACTIVE', 'UNVERIFIED')`,
            [
                first_name,
                last_name,
                email || null,
                phone,
                password_hash
            ]
        );

        const customerId = result.insertId;

        // Create default customer limits
        await db.execute(
            `INSERT INTO customer_limits
            (
                customer_id,
                risk_score,
                risk_tier,
                booking_limit,
                deposit_percentage,
                outstanding_balance,
                status
            )
            VALUES (?, 0, 'NEW', 30000.00, 50.00, 0.00, 'ACTIVE')`,
            [customerId]
        );

        // Registration successful
        return res.status(201).json({
            success: true,
            message: "Customer registered successfully",
            customer: {
                id: customerId,
                first_name,
                last_name,
                email: email || null,
                phone
            }
        });

    } catch (error) {
        console.error("Registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to register customer"
        });
    }
});


/*
|--------------------------------------------------------------------------
| LOGIN
|--------------------------------------------------------------------------
| POST /api/auth/login
|--------------------------------------------------------------------------
*/
router.post("/login", async (req, res) => {
    try {
        const {
            email,
            phone,
            password
        } = req.body;

        // Validate login fields
        if ((!email && !phone) || !password) {
            return res.status(400).json({
                success: false,
                message: "Email or phone and password are required"
            });
        }

        // Find customer
        const [customers] = await db.execute(
            `SELECT *
             FROM customers
             WHERE email = ? OR phone = ?
             LIMIT 1`,
            [email || null, phone || null]
        );

        if (customers.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/phone or password"
            });
        }

        const customer = customers[0];

        // Compare password
        const passwordMatch = await bcrypt.compare(
            password,
            customer.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/phone or password"
            });
        }

        // Check account status
        if (customer.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Customer account is not active"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: customer.id,
                email: customer.email,
                phone: customer.phone
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        // Login successful
        return res.json({
            success: true,
            message: "Login successful",
            token,
            customer: {
                id: customer.id,
                first_name: customer.first_name,
                last_name: customer.last_name,
                email: customer.email,
                phone: customer.phone,
                status: customer.status,
                verification_status: customer.verification_status
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to login customer"
        });
    }
});


/*
|--------------------------------------------------------------------------
| GET CURRENT CUSTOMER
|--------------------------------------------------------------------------
| GET /api/auth/me
| Requires JWT authentication
|--------------------------------------------------------------------------
*/
router.get("/me", authenticateToken, async (req, res) => {
    try {
        // Get customer using ID stored inside JWT
        const [customers] = await db.execute(
            `SELECT
                id,
                first_name,
                last_name,
                email,
                phone,
                status,
                verification_status,
                created_at,
                updated_at
             FROM customers
             WHERE id = ?
             LIMIT 1`,
            [req.user.id]
        );

        // Customer not found
        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer not found"
            });
        }

        // Return customer profile
        return res.json({
            success: true,
            customer: customers[0]
        });

    } catch (error) {
        console.error("Profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customer profile"
        });
    }
});


/*
|--------------------------------------------------------------------------
| EXPORT ROUTER
|--------------------------------------------------------------------------
*/
module.exports = router;