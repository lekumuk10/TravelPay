import { useState } from "react";

function Hotels({ onBack, onSelectHotel }) {
  const [destination, setDestination] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);

  const [hotels, setHotels] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (e) => {
    e.preventDefault();

    console.log("SEARCH BUTTON CLICKED");

    setError("");
    setHotels([]);
    setSearched(false);

    if (!destination || !checkIn || !checkOut) {
      setError(
        "Please enter a destination, check-in date and check-out date."
      );
      return;
    }

    if (checkOut <= checkIn) {
      setError("Check-out date must be after check-in date.");
      return;
    }

    setLoading(true);

    try {
      const params = new URLSearchParams();

      params.append("destination", destination);
      params.append("check_in", checkIn);
      params.append("check_out", checkOut);
      params.append("guests", guests);

      const url =
        `http://localhost:5000/api/hotels/search?${params.toString()}`;

      console.log("Searching:", url);

      const response = await fetch(url);

      console.log("HTTP status:", response.status);

      const data = await response.json();

      console.log("API response:", data);

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to search hotels."
        );
      }

      setHotels(data.hotels || []);
      setSearched(true);

    } catch (error) {
      console.error("Hotel search error:", error);

      setError(
        error.message || "Unable to search hotels."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hotels-page">

      {/* HEADER */}

      <header className="hotels-header">

        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          ← Back
        </button>

        <div className="auth-logo">
          Travel<span>Pay</span>
        </div>

      </header>


      {/* SEARCH */}

      <section className="hotel-search-section">

        <div className="hotel-search-container">

          <p className="section-label">
            TRAVELPAY HOTELS
          </p>

          <h1>
            Find your perfect stay
          </h1>

          <p className="section-description">
            Search hotels, compare rooms and book your stay.
          </p>


          <form
            className="hotel-search-form"
            onSubmit={handleSearch}
          >

            {/* DESTINATION */}

            <div className="search-field">

              <label htmlFor="destination">
                Destination
              </label>

              <input
                id="destination"
                type="text"
                placeholder="Where are you going?"
                value={destination}
                onChange={(e) =>
                  setDestination(e.target.value)
                }
              />

            </div>


            {/* CHECK-IN */}

            <div className="search-field">

              <label htmlFor="checkIn">
                Check-in
              </label>

              <input
                id="checkIn"
                type="date"
                value={checkIn}
                onChange={(e) =>
                  setCheckIn(e.target.value)
                }
              />

            </div>


            {/* CHECK-OUT */}

            <div className="search-field">

              <label htmlFor="checkOut">
                Check-out
              </label>

              <input
                id="checkOut"
                type="date"
                value={checkOut}
                onChange={(e) =>
                  setCheckOut(e.target.value)
                }
              />

            </div>


            {/* GUESTS */}

            <div className="search-field">

              <label htmlFor="guests">
                Guests
              </label>

              <select
                id="guests"
                value={guests}
                onChange={(e) =>
                  setGuests(Number(e.target.value))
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


            {/* SEARCH BUTTON */}

            <button
              type="submit"
              className="hotel-search-button"
              disabled={loading}
            >
              {loading
                ? "Searching..."
                : "Search Hotels"}
            </button>

          </form>


          {/* ERROR */}

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

        </div>

      </section>


      {/* RESULTS */}

      <section className="hotel-results">

        {searched && hotels.length === 0 && !loading && (

          <div className="no-hotels">

            <h2>
              No hotels found
            </h2>

            <p>
              We couldn't find hotels matching your search.
            </p>

          </div>

        )}


        {hotels.length > 0 && (

          <>

            <div className="results-header">

              <h2>
                Available Hotels
              </h2>

              <span>
                {hotels.length} hotel
                {hotels.length !== 1 ? "s" : ""}
              </span>

            </div>


            <div className="hotel-grid">

              {hotels.map((hotel) => (

                <div
                  className="hotel-card"
                  key={hotel.id}
                >

                  <div className="hotel-image">

                    {hotel.image_url ? (

                      <img
                        src={hotel.image_url}
                        alt={hotel.hotel_name || hotel.name}
                      />

                    ) : (

                      <div className="hotel-image-placeholder">
                        Hotel
                      </div>

                    )}

                  </div>


                  <div className="hotel-content">

                    <h3>
                      {hotel.hotel_name || hotel.name}
                    </h3>

                    <p className="hotel-location">
                      {hotel.city}

                      {hotel.country
                        ? `, ${hotel.country}`
                        : ""}
                    </p>


                    {hotel.description && (

                      <p className="hotel-description">
                        {hotel.description}
                      </p>

                    )}


                    <div className="hotel-bottom">

                      <div>

                        <span className="price-label">
                          From
                        </span>

                        <strong>
                          KES{" "}
                          {Number(
                            hotel.price_per_night || 0
                          ).toLocaleString()}
                        </strong>

                        <span className="price-night">
                          / night
                        </span>

                      </div>


                      <button
                        type="button"
                        className="view-hotel-button"
                        onClick={() =>
                          onSelectHotel(hotel)
                        }
                      >
                        View Hotel
                      </button>

                    </div>

                  </div>

                </div>

              ))}

            </div>

          </>

        )}

      </section>

    </div>
  );
}

export default Hotels;