import React, { useState } from "react";
import { ApexProvider, ApexContext } from "./Context/ApexContext";

import FleetPage from "./Pages/HomePage";
import { DashboardPage } from "./Pages/DashboardPage";
import { AdminPage } from "./Pages/AdminPage";
import { VehicleDetails } from "./Pages/VehicleDetails";
import "./index.css";

export const AppRoutes = () => {
  const {user}=React.useContext(ApexContext);
  const admin=user?.role==="admin";
  return <Workspace key={admin?"admin":"public"} admin={admin}/>;
};

const Workspace = ({admin}) => {
  const [activePage, setActivePage] = useState(admin?"admin":"fleet");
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
