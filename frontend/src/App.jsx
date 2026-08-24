import { useState } from "react";

import Login from "./components/Login";
import Register from "./components/Register";
import Hotels from "./components/Hotels";
import HotelDetails from "./components/HotelDetails";
import BookingReview from "./components/BookingReview";

import "./App.css";

function App() {

  const [page, setPage] = useState("home");
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [hotelSearch, setHotelSearch] = useState(null);
  const [bookingData, setBookingData] = useState(null);

  const [customer, setCustomer] = useState(() => {

    const saved =
      localStorage.getItem(
        "travelpay_customer"
      );

    return saved
      ? JSON.parse(saved)
      : null;

  });

  const handleLogin = (customerData) => {

    setCustomer(customerData);

    setPage("dashboard");

  };
  const handleSelectHotel = (hotel, searchData) => {

  setSelectedHotel(hotel);

  setHotelSearch(searchData);

  setPage("hotel-details");

};

  const handleLogout = () => {

    localStorage.removeItem(
      "travelpay_token"
    );

    localStorage.removeItem(
      "travelpay_customer"
    );

    setCustomer(null);

    setPage("home");

  };

  if (page === "login") {

    return (
      <Login
        onLogin={handleLogin}
        onRegister={() => setPage("register")}
      />
    );

  }

  if (page === "register") {

    return (
      <Register
        onLogin={() => setPage("login")}
        onRegistered={() => setPage("login")}
      />
    );

  }
if (page === "hotels") {
  return (
    <Hotels
      onBack={() => setPage("home")}
      onSelectHotel={handleSelectHotel}
    />
  );
}

if (page === "hotel-details") {
  return (
    <HotelDetails
      hotel={selectedHotel}
      searchData={hotelSearch}
      onBack={() => setPage("hotels")}
      onBook={(data) => {
        console.log("BOOKING DATA RECEIVED:", data);
        setBookingData(data);
        setPage("booking-review");

      }}
    />
  );
}
if (page === "booking-review") {
  return (
    <BookingReview
      bookingData={bookingData}
      onBack={() =>  setPage("hotel-details")
      }
      onConfirm={async (data) => {
    console.log("CONFIRM BOOKING:", data);

    try {
        const response = await fetch(
            "http://localhost:5000/api/hotels/book",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    customer_id: 1,
                    hotel_id: data.hotel.id,
                    room_id: 1,

                    check_in: data.searchData.checkIn,
                    check_out: data.searchData.checkOut,

                    guests: data.searchData.guests,

                    special_requests:
                        data.customer.specialRequests || ""
                })
            }
        );

        const result = await response.json();

        console.log("BOOKING API RESPONSE:", result);

        if (!response.ok || !result.success) {
            alert(
                result.message ||
                "Unable to create booking"
            );
            return;
        }

        alert(
  `Booking created successfully!\n\n` +
  `Reference: ${result.booking.booking_reference}\n` +
  `Hotel: ${result.booking.hotel.name}\n` +
  `Total: ${result.booking.pricing.currency} ${Number(
    result.booking.pricing.total_customer_amount
  ).toLocaleString()}`
);
        

        // We'll replace this with the payment page next
        console.log(
            "BOOKING CREATED:",
            result.booking
        );

    } catch (error) {
        console.error(
            "BOOKING ERROR:",
            error
        );

        alert(
            "Unable to connect to the booking server."
        );
    }
}}
/>
  );
}


if (page === "dashboard") {
}
  if (page === "dashboard") {

    return (

      <div className="dashboard">

        <header className="navbar">

          <div className="logo">
            Travel<span>Pay</span>
          </div>

          <button
            className="logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>

        </header>

        <main className="dashboard-content">

          <div className="dashboard-header">

            <p className="dashboard-label">
              TRAVELPAY ACCOUNT
            </p>

            <h1>
              Welcome, {customer?.first_name}
            </h1>

            <p>
              Manage your TravelPay account
              and hotel bookings.
            </p>

          </div>

          <div className="dashboard-grid">

            <div className="dashboard-card">

              <h3>
                My Profile
              </h3>

              <p>
                {customer?.first_name}{" "}
                {customer?.last_name}
              </p>

              <p>
                {customer?.phone}
              </p>

              <p>
                {customer?.email ||
                  "No email provided"}
              </p>

            </div>

            <div className="dashboard-card">

              <h3>
                My Bookings
              </h3>

              <p className="empty-state">
                You don't have any bookings yet.
              </p>

              <button
                className="dashboard-button"
                onClick={() => setPage("hotels")}
              >
                Find a Hotel
              </button>

            </div>

          </div>

        </main>

      </div>

    );

  }

  return (

    <div className="travelpay-app">

      <header className="navbar">

        <div className="logo">
          Travel<span>Pay</span>
        </div>

        <nav>

          <a href="#home">
            Home
          </a>

          <a href="#hotels">
            Hotels
          </a>

          <a href="#bookings">
            My Bookings
          </a>

          <a href="#about">
            About
          </a>

        </nav>

        <div className="nav-actions">

          <button
            className="login-btn"
            onClick={() => setPage("login")}
          >
            Login
          </button>

          <button
            className="register-btn"
            onClick={() => setPage("register")}
          >
            Register
          </button>

        </div>

      </header>

      <main>

        <section
          className="hero"
          id="home"
        >

          <div className="hero-content">

            <p className="hero-label">
              TRAVEL • STAY • PAY
            </p>

            <h1>
              Find your perfect
              <br />
              <span>
                stay anywhere.
              </span>
            </h1>

            <p className="hero-text">
              Discover hotels, choose your
              room and book your stay with
              TravelPay.
            </p>

            <div className="search-box">

              <div className="search-field">

                <label>
                  Destination
                </label>

                <input
                  type="text"
                  placeholder="Where are you going?"
                />

              </div>

              <div className="search-field">

                <label>
                  Check in
                </label>

                <input type="date" />

              </div>

              <div className="search-field">

                <label>
                  Check out
                </label>

                <input type="date" />

              </div>

              <div className="search-field">

                <label>
                  Guests
                </label>

                <select>

                  <option>
                    1 Guest
                  </option>

                  <option>
                    2 Guests
                  </option>

                  <option>
                    3 Guests
                  </option>

                  <option>
                    4 Guests
                  </option>

                  <option>
                    5+ Guests
                  </option>

                </select>

              </div>

              <button className="search-btn">
                Search
              </button>

            </div>

          </div>

        </section>

        <section
          className="features"
          id="hotels"
        >

          <div className="section-heading">

            <p>
              WHY TRAVELPAY
            </p>

            <h2>
              Everything you need
              for your stay
            </h2>

          </div>

          <div className="feature-grid">

            <div className="feature-card">

              <div className="feature-icon">
                🏨
              </div>

              <h3>
                Hotels
              </h3>

              <p>
                Browse available hotels
                and find accommodation
                that fits your needs.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">
                🔐
              </div>

              <h3>
                Secure Account
              </h3>

              <p>
                Your TravelPay account
                keeps your bookings and
                personal information secure.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">
                💳
              </div>

              <h3>
                Easy Payments
              </h3>

              <p>
                Manage your hotel payments
                through a simple and
                convenient experience.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">
                📱
              </div>

              <h3>
                Manage Bookings
              </h3>

              <p>
                View and manage your hotel
                reservations from your account.
              </p>

            </div>

          </div>

        </section>

        <section
          className="cta"
          id="about"
        >

          <div>

            <p>
              READY TO TRAVEL?
            </p>

            <h2>
              Your next stay starts here.
            </h2>

          </div>

          <button
            className="register-btn"
            onClick={() => setPage("register")}
          >
            Create Account
          </button>

        </section>

      </main>

      <footer>

        <div className="logo">
          Travel<span>Pay</span>
        </div>

        <p>
          © 2026 TravelPay. All rights reserved.
        </p>

      </footer>

    </div>

  );
}

export default App;