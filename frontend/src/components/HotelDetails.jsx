import { useState } from "react";

function HotelDetails({
  hotel,
  searchData,
  onBack,
  onBook,
}) {
  const [guests, setGuests] = useState(
    searchData?.guests || 1
  );

  const [showBookingForm, setShowBookingForm] = useState(false);

  const [customer, setCustomer] = useState({
    fullName: "",
    email: "",
    phone: "",
    specialRequests: "",
  });

  if (!hotel) {
    return (
      <div className="hotel-details-page">
        <p>No hotel selected.</p>

        <button onClick={onBack}>
          ← Back to Hotels
        </button>
      </div>
    );
  }

  const checkIn = searchData?.checkIn || "";
  const checkOut = searchData?.checkOut || "";

  const pricePerNight = Number(
    hotel.price_per_night || 0
  );

  const calculateNights = () => {
    if (!checkIn || !checkOut) {
      return 1;
    }

    const start = new Date(checkIn);
    const end = new Date(checkOut);

    const difference =
      end.getTime() - start.getTime();

    const nights = Math.ceil(
      difference / (1000 * 60 * 60 * 24)
    );

    return nights > 0 ? nights : 1;
  };

  const nights = calculateNights();

  const totalPrice =
    pricePerNight * nights;

  const handleCustomerChange = (e) => {
    const { name, value } = e.target;

    setCustomer((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleContinue = (e) => {
    e.preventDefault();

    if (
      !customer.fullName.trim() ||
      !customer.email.trim() ||
      !customer.phone.trim()
    ) {
      alert(
        "Please enter your full name, email address and phone number."
      );
      return;
    }

    const bookingData = {
      hotel,
      searchData: {
        ...searchData,
        guests,
      },
      customer,
      nights,
      pricePerNight,
      totalPrice,
    };

    console.log(
      "Booking details:",
      bookingData
    );

    onBook(bookingData);
  };

  return (
    <div className="hotel-details-page">

      {/* Back */}

      <div className="hotel-details-top">

        <button
          className="back-button"
          onClick={onBack}
        >
          ← Back to Hotels
        </button>

      </div>


      {/* Header */}

      <div className="hotel-details-header">

        <div className="auth-logo">
          Travel<span>Pay</span>
        </div>

        <p className="section-label">
          HOTEL
        </p>

      </div>


      {/* Hotel information */}

      <div className="hotel-details-container">

        <div className="hotel-details-image">

          {hotel.image_url ? (
            <img
              src={hotel.image_url}
              alt={hotel.name}
            />
          ) : (
            <div className="hotel-image-placeholder">
              Hotel
            </div>
          )}

        </div>


        <div className="hotel-details-content">

          <h1>
            {hotel.name}
          </h1>

          <p className="hotel-location">
            📍 {hotel.city}
            {hotel.country
              ? `, ${hotel.country}`
              : ""}
          </p>


          <p className="hotel-rating">
            {"★".repeat(
              Math.round(
                Number(hotel.star_rating || 0)
              )
            )}

            <span>
              Hotel
            </span>
          </p>


          <h2>
            About this hotel
          </h2>

          <p className="hotel-description">
            {hotel.description ||
              "Enjoy a comfortable stay at this hotel."}
          </p>


          <h2>
            Location
          </h2>

          <p>
            {hotel.address ||
              `${hotel.city}, ${hotel.country || ""}`}
          </p>


          {/* Price */}

          <div className="hotel-price">

            <span>
              From
            </span>

            <strong>
              KES{" "}
              {pricePerNight.toLocaleString()}
            </strong>

            <span>
              / night
            </span>

          </div>


          {/* Search information */}

          <div className="booking-summary">

            <div>
              <span>
                Check-in
              </span>

              <strong>
                {checkIn || "Not selected"}
              </strong>
            </div>


            <div>
              <span>
                Check-out
              </span>

              <strong>
                {checkOut || "Not selected"}
              </strong>
            </div>


            <div>
              <span>
                Guests
              </span>

              <select
                value={guests}
                onChange={(e) =>
                  setGuests(
                    Number(e.target.value)
                  )
                }
              >
                <option value={1}>
                  1 Guest
                </option>

                <option value={2}>
                  2 Guests
                </option>

                <option value={3}>
                  3 Guests
                </option>

                <option value={4}>
                  4 Guests
                </option>

                <option value={5}>
                  5 Guests
                </option>

                <option value={6}>
                  6 Guests
                </option>
              </select>
            </div>

          </div>


          {/* Total */}

          <div className="booking-price">

            <div>
              KES{" "}
              {pricePerNight.toLocaleString()}
              {" × "}
              {nights}{" "}
              {nights === 1
                ? "night"
                : "nights"}
            </div>

            <strong>
              Total KES{" "}
              {totalPrice.toLocaleString()}
            </strong>

          </div>


          {!showBookingForm ? (

            <button
              className="book-now-button"
              onClick={() =>
                setShowBookingForm(true)
              }
            >
              Book Now
            </button>

          ) : (

            <form
              className="booking-form"
              onSubmit={handleContinue}
            >

              <h2>
                Guest Details
              </h2>

              <p>
                Enter the details of the person
                making this booking.
              </p>


              <div className="form-group">

                <label>
                  Full Name *
                </label>

                <input
                  type="text"
                  name="fullName"
                  placeholder="Enter your full name"
                  value={customer.fullName}
                  onChange={handleCustomerChange}
                  required
                />

              </div>


              <div className="form-group">

                <label>
                  Email Address *
                </label>

                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={customer.email}
                  onChange={handleCustomerChange}
                  required
                />

              </div>


              <div className="form-group">

                <label>
                  Phone Number *
                </label>

                <input
                  type="tel"
                  name="phone"
                  placeholder="07XXXXXXXX"
                  value={customer.phone}
                  onChange={handleCustomerChange}
                  required
                />

              </div>


              <div className="form-group">

                <label>
                  Special Requests
                </label>

                <textarea
                  name="specialRequests"
                  placeholder="Optional requests..."
                  value={
                    customer.specialRequests
                  }
                  onChange={handleCustomerChange}
                  rows="4"
                />

              </div>


              <div className="booking-form-actions">

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setShowBookingForm(false)
                  }
                >
                  Back
                </button>


                <button
                  type="submit"
                  className="book-now-button"
                >
                  Continue
                </button>

              </div>

            </form>

          )}

        </div>

      </div>

    </div>
  );
}

export default HotelDetails;