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
        hotel_name,
        description,
        country,
        city,
        address,
        phone,
        email,
        website,
        star_rating,
        status
    FROM hotels
    WHERE status = 'ACTIVE'
      AND (
          hotel_name LIKE ?
          OR city LIKE ?
          OR country LIKE ?
      )
    ORDER BY star_rating DESC, hotel_name ASC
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

        console.error("Hotel search error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to search hotels"
        });

    }
});


module.exports = router;