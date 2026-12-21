import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { ArrowLeft, MapPin, ChevronDown, User } from 'lucide-react';
import { ApexContext } from '../Context/ApexContext';

import { VehicleGallery } from '../Components/VehicleGallery';
import { VehicleSpecs } from '../Components/VehicleSpecs';
import { VehicleFeatures } from '../Components/VehicleFeatures';
import { RentalBookingCard } from '../Components/RentalBookingCard';
import { VehicleReviews } from '../Components/VehicleReviews';
import { SimilarVehicles } from '../Components/SimilarVehicles';
import { ExternalLinks } from '../Components/ExternalLinks';
import {AuthModal} from '../Components/ApexAuthModal';
import {Calendar,Checkout as BookingConfirmationModal} from '../Components/RentalTools';

const API_URL = 'http://localhost:5000/api';
export const VehicleDetails = ({ vehicleId, onBack, onBookings, onViewSimilar }) => {
  const { user } = useContext(ApexContext);

  const [login,signIn] = useState(false);
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(null);

  const fetchVehicle = React.useCallback(async (signal) => {
    if (!vehicleId) return;
    setLoading(true);
    setError('');
    try {
      const res = await axios.get(`${API_URL}/vehicles/${vehicleId}`, {signal});
      if (!signal?.aborted) setVehicle(res.data);
    } catch {
      if (!signal?.aborted) setError('Failed to load vehicle details. Please try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    const controller=new AbortController();
    fetchVehicle(controller.signal);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return ()=>controller.abort();
  }, [fetchVehicle]);

  const handleConfirmOpen = (bookingData) => {
    setPendingBooking(bookingData);
    setShowConfirmModal(true);
  };

  const handleConfirmed = () => {
    onBookings?.();
    setShowConfirmModal(false);
    setPendingBooking(null);
  };


  return <div className="ridePage">
    <style>{rideStyles}</style>
    <div className="rideTop"><div>
      <button onClick={onBack}><ArrowLeft size={17}/> Back to Fleet</button>
      <span>Wheels<em>On</em>Road</span>
      {!user?<button onClick={()=>signIn(true)}><User size={16}/>Sign in</button>:<button onClick={onBookings}>{user.role==="admin"?"Admin":"My bookings"}</button>}
    </div></div>
    <AuthModal isOpen={login} onClose={()=>signIn(false)}/>
    <main className="rideContent">
    {loading?<div className="loadingRide" role="status">Loading your ride…</div>:error?<div role="alert">{error} <button onClick={()=>fetchVehicle()}>Retry</button></div>:vehicle&&<>
      <div className="rideHeading">
        <small>{vehicle.vehicleType==='Car'?'Car':'Bike'} &nbsp; / &nbsp; {vehicle.category}</small>
        <h1>{vehicle.title}</h1>
        <p><MapPin size={16}/> Bengaluru · Demo rental &nbsp; { [vehicle.engineCC&&vehicle.engineCC+' cc',vehicle.transmission,vehicle.fuelType,vehicle.year].filter(Boolean).join(' · ') }</p>
      </div>
      <div className="rideGrid">
        <div className="photos"><VehicleGallery images={vehicle.images} title={vehicle.title}/></div>
        <aside className="booking">
          {vehicle.isAvailable?<><Calendar key={vehicleId} id={vehicleId}/><RentalBookingCard key={vehicleId} vehicle={vehicle} user={user} onConfirm={handleConfirmOpen}/></>:<p>Out of service. Choose another vehicle.</p>}
        </aside>
        <section className="info">
          {vehicle.description&&<p className="rideDescription">{vehicle.description}</p>}
          <VehicleSpecs vehicle={vehicle}/>
          {vehicle.features?.length>0&&<VehicleFeatures features={vehicle.features} vehicleType={vehicle.vehicleType}/>}
          <details><summary>Rental information <ChevronDown size={17}/></summary>
            <p>The price depends on your dates. Weekend rates apply. Rentals of 7 days or more receive 10% off before deposit. The total includes a refundable deposit. This demo does not charge your account.</p>
            {vehicle.includedItems?.map(item=><p key={item}>{item}</p>)}
          </details>
          <details><summary>Sources and photo credits <ChevronDown size={17}/></summary>
              {vehicle.specifications?.['Photo credit'] ? (
                <section style={{color:'#CBD5E1',marginBottom:24,lineHeight:1.6}}>
                  <h3>Sources and photo credits</h3>
                  <p>Photo by {vehicle.specifications['Photo credit']} · {vehicle.specifications['Image license']}. Year and trim may vary. Rental rates and availability are for demonstration.</p>
                  {Object.entries({specifications:'Wikipedia contributors', officialWebsite:'Photo on Wikimedia Commons', brochure:'Image license', video:'Car specifications (ODbL)'}).map(([key,label])=>{
                    const url=vehicle.externalLinks?.[key];
                    return url?.startsWith('https://') && <a key={key} style={{color:'#FFAB65',marginRight:16}} href={url} target="_blank" rel="noopener noreferrer">{label}</a>;
                  })}
                </section>
              ) : <ExternalLinks links={vehicle.externalLinks} />}


          </details>
          <details><summary>Reviews ({vehicle.reviewCount||0}) <ChevronDown size={17}/></summary>
            <VehicleReviews vehicle={vehicle} user={user} onReviewAdded={()=>fetchVehicle()}/>
          </details>
        </section>
      </div>
      <SimilarVehicles key={vehicleId} vehicleId={vehicle._id} vehicleType={vehicle.vehicleType} onViewDetails={v=>onViewSimilar?.(v._id)}/>
    </>}
    </main>
      {/* Booking Confirmation Modal */}
      {showConfirmModal && vehicle && pendingBooking && (
        <BookingConfirmationModal
          vehicle={vehicle}
          bookingData={pendingBooking}
          onClose={() => { setShowConfirmModal(false); setPendingBooking(null); }}
          onConfirmed={handleConfirmed}
        />
      )}


  </div>;
};
const rideStyles=`
.ridePage{background:#101113;color:white;min-height:100vh;font-family:Inter,Arial,sans-serif;color-scheme:dark}
.ridePage *{box-sizing:border-box}
.rideContent,.rideTop>div{width:min(90%,1200px);margin:auto}
.rideTop{position:sticky;top:0;z-index:50;background:#101113f7;border-bottom:1px solid #303236}
.rideTop>div,.rideTop button,.rideHeading p,.ridePage summary{display:flex;align-items:center;gap:9px}
.rideTop>div{height:70px;justify-content:space-between}
.rideTop span{font-weight:800;letter-spacing:-1px;font-size:21px}
.rideTop em,.rideHeading small{color:#ff874d;font-style:normal}
.rideTop button,.rideContent [role=alert] button{background:#1c1e23;color:white;border:1px solid #37383c;padding:11px 14px;cursor:pointer;border-radius:12px;font-weight:600}
.rideContent{padding:32px 0 80px;overflow-wrap:anywhere}
.rideHeading small{font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase}
.rideHeading h1{margin:9px 0;font-size:clamp(31px,4vw,53px);letter-spacing:-.05em;line-height:1.1}
.rideHeading p,.rideContent details p,.rideDescription{color:#c1c5ce;font-size:15px;line-height:1.65;margin-bottom:23px}
.rideGrid{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:0 32px;align-items:start;grid-template-areas:"photos booking" "info booking";grid-template-rows:auto 1fr}
.rideGrid>*{min-width:0}
.rideGrid .photos{grid-area:photos}
.rideGrid .info{grid-area:info}
.rideGrid .booking{grid-area:booking;position:sticky;top:84px;max-height:calc(100dvh - 96px);overflow:auto;border-radius:20px}
.rideGrid .booking>div{position:static!important;background:#1a1b1f!important}
.rideGrid .booking small{display:block;margin:12px 0}
.rideGrid .booking input:focus-visible,.rideGrid .booking select:focus-visible{outline:2px solid #ff874d!important}
.rideGrid .booking input,.rideGrid .booking select{min-width:0;max-width:100%}
.rideGrid .booking div{min-width:0}
.ridePage details{border-top:1px solid #383a40}
.ridePage summary{justify-content:space-between;cursor:pointer;padding:20px 0;font-size:17px;font-weight:600;list-style:none}
.ridePage summary::-webkit-details-marker{display:none}
.ridePage details[open] summary svg{transform:rotate(180deg)}
.ridePage details h3{margin:10px 0}
.ridePage details section h3{display:none}
@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:900px){
.rideGrid{grid-template-areas:"photos" "booking" "info";grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto}
.rideGrid .booking{position:static;max-height:none;overflow:visible;margin-bottom:24px}
.rideGrid .booking>div{padding:18px!important}
.rideGrid .booking input,.rideGrid .booking select{padding:9px 5px!important}
.rideContent{padding-top:24px}
.rideHeading p{font-size:13px}
}
@media(max-width:560px){.rideTop span{display:none}.rideTop>div{height:60px}.rideContent,.rideTop>div{width:92%}}
`;
