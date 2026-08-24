function BookingReview({
  bookingData,
  onBack,
  onConfirm,
}) {
  if (!bookingData) {
    return (
      <div className="booking-review-page">
        <h2>No booking information found.</h2>

        <button onClick={onBack}>
          ← Back
        </button>
      </div>
    );
  }

  const {
    hotel,
    searchData,
    customer,
    nights,
    pricePerNight,
    totalPrice,
  } = bookingData;

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return date;
    }

    return parsed.toLocaleDateString(
      "en-GB",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  };

  return (
    <div className="booking-review-page">

      {/* Header */}

      <header className="booking-review-header">

        <button
          className="back-button"
          onClick={onBack}
        >
          ← Back
        </button>

        <div className="auth-logo">
          Travel<span>Pay</span>
        </div>

      </header>


      {/* Main */}

      <main className="booking-review-container">

        <div className="section-label">
          TRAVELPAY HOTELS
        </div>

        <h1>
          Review Your Booking
        </h1>

        <p className="section-description">
          Please check your booking details
          before continuing.
        </p>


        {/* Hotel */}

        <section className="review-card">

          <h2>
            Hotel
          </h2>

          <div className="review-hotel">

            <div>

              <h3>
                {hotel.name}
              </h3>

              <p>
                📍 {hotel.city}
                {hotel.country
                  ? `, ${hotel.country}`
                  : ""}
              </p>

              {hotel.address && (
                <p>
                  {hotel.address}
                </p>
              )}

            </div>

          </div>

        </section>


        {/* Stay */}

        <section className="review-card">

          <h2>
            Stay Details
          </h2>

          <div className="review-grid">

            <div>
              <span>
                Check-in
              </span>

              <strong>
                {formatDate(
                  searchData?.checkIn
                )}
              </strong>
            </div>


            <div>
              <span>
                Check-out
              </span>

              <strong>
                {formatDate(
                  searchData?.checkOut
                )}
              </strong>
            </div>


            <div>
              <span>
                Guests
              </span>

              <strong>
                {searchData?.guests || 1}
              </strong>
            </div>


            <div>
              <span>
                Nights
              </span>

              <strong>
                {nights}
              </strong>
            </div>

          </div>

        </section>


        {/* Guest */}

        <section className="review-card">

          <h2>
            Guest Details
          </h2>

          <div className="guest-details">

            <div>
              <span>
                Full Name
              </span>

              <strong>
                {customer?.fullName}
              </strong>
            </div>


            <div>
              <span>
                Email
              </span>

              <strong>
                {customer?.email}
              </strong>
            </div>


            <div>
              <span>
                Phone
              </span>

              <strong>
                {customer?.phone}
              </strong>
            </div>


            {customer?.specialRequests && (
              <div>
                <span>
                  Special Requests
                </span>

                <strong>
                  {customer.specialRequests}
                </strong>
              </div>
            )}

          </div>

        </section>


        {/* Price */}

        <section className="review-card">

          <h2>
            Price Summary
          </h2>

          <div className="price-summary">

            <div>
              <span>
                Room price
              </span>

              <strong>
                KES{" "}
                {Number(
                  pricePerNight
                ).toLocaleString()}
              </strong>
            </div>


            <div>
              <span>
                Nights
              </span>

              <strong>
                × {nights}
              </strong>
            </div>


            <div className="total-row">

              <span>
                Total
              </span>

              <strong>
                KES{" "}
                {Number(
                  totalPrice
                ).toLocaleString()}
              </strong>

            </div>

          </div>

        </section>


        {/* Actions */}

        <div className="review-actions">

          <button
            className="secondary-button"
            onClick={onBack}
          >
            ← Edit Details
          </button>


          <button
            className="book-now-button"
            onClick={() =>
              onConfirm(bookingData)
            }
          >
            Confirm Booking
          </button>

        </div>

      </main>

    </div>
  );
}

export default BookingReview;