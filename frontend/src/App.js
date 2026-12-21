import React, { useState } from "react";
import { ApexProvider, ApexContext } from "./Context/ApexContext";

import BusinessIntroPage from "./Pages/BusinessIntroPage";
import FleetPage from "./Pages/HomePage";
import { DashboardPage } from "./Pages/DashboardPage";
import { AdminPage } from "./Pages/AdminPage";
import { VehicleDetails } from "./Pages/VehicleDetails";
import "./index.css";

export const AppRoutes = () => {
  const {user}=React.useContext(ApexContext);
  const admin=user?.role==="admin";
  return <Workspace key={admin?"admin":"public"} admin={admin} signedIn={!!user}/>;
};

const Workspace = ({admin, signedIn}) => {
  const [activePage, setActivePage] = useState(() => {
    if (admin) return "admin";
    if (signedIn || window.location.hash.startsWith("#trip?")) return "fleet";
    try {
      if (localStorage.getItem("apexlease_token")) return "fleet";
    } catch { /* Storage may be disabled. */ }
    return "intro";
  });
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);


  const handlePageChange = (page) => {
    setActivePage(page);
    setSelectedVehicleId(null);
    window.scrollTo(0, 0);
  };

  const position = React.useRef(0);
  const handleViewVehicle = (vehicleId) => {
    if(activePage === 'fleet') position.current = window.scrollY;
    setSelectedVehicleId(vehicleId);
    setActivePage("vehicleDetails");
    window.scrollTo(0, 0);
  };

  const handleBackToFleet = () => {
    setSelectedVehicleId(null);
    setActivePage("fleet");
    requestAnimationFrame(() => window.scrollTo(0,position.current));
  };

  if (activePage === "vehicleDetails" && selectedVehicleId) {
    return (
      <VehicleDetails
        vehicleId={selectedVehicleId}
        onBack={handleBackToFleet}
        onBookings={() => handlePageChange("dashboard")}
        onViewSimilar={handleViewVehicle}
      />
    );
  }

  if (!admin && activePage === "dashboard") {
    return <DashboardPage onPageChange={handlePageChange} />;
  }

  if (admin && (activePage === "admin" || activePage === "dashboard")) {
    return <AdminPage onPageChange={handlePageChange} />;
  }

  if (activePage === "intro" && !signedIn) {
    return <BusinessIntroPage onExploreWheelsOnRoad={() => handlePageChange("fleet")} />;
  }

  // Default: Fleet / Home page (bikes & cars)
  return (
    <FleetPage
      onNavigate={handlePageChange}
      onPageChange={handlePageChange}
      onViewVehicle={handleViewVehicle}
    />
  );
};

function App() {
  return (
    <ApexProvider>
      <AppRoutes />
    </ApexProvider>
  );
}

export default App;
