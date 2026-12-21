import {AppRoutes} from '../App';
import React from 'react';
import {render,screen,fireEvent,waitFor,act} from '@testing-library/react';
import axios from 'axios';
import {AdminPage} from './AdminPage';
import {ApexContext} from '../Context/ApexContext';
jest.mock('axios',()=>({get:jest.fn(),put:jest.fn()}));
const v={_id:'v',title:'MT-15',vehicleType:'Superbike',brand:'Yamaha',category:'100–200 cc',dailyRate:500,weekendSurgeRate:600,securityDeposit:500,engineCC:155,powerHP:18,locationBranch:'Bengaluru',images:['https://example.com/photo','https://example.com/other']};
const b={_id:'abc123456',vehicle:v,user:{name:'Sample'},totalCost:1500,securityDeposit:500,status:'Pending Approval',paymentStatus:'PAYMENT_PENDING',startDate:'2026-12-21',endDate:'2026-12-23',totalDays:2};
const updateVehicle=jest.fn(),deleteVehicle=jest.fn();
beforeEach(()=>{
 window.scrollTo=jest.fn();
 window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
 window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
 axios.get.mockImplementation(url=>Promise.resolve({data:url.endsWith('payment-settings')?{upiName:'Sample',upiId:'sample@bank'}:[b,{...b,_id:'other',status:'Completed',paymentStatus:'CONFIRMED'}]}));
 axios.put.mockResolvedValue({data:{status:'Confirmed'}});
});
function view(role='admin'){render(<ApexContext.Provider value={{user:{role},vehicles:[v],updateVehicle,deleteVehicle}}><AdminPage onPageChange={jest.fn()}/></ApexContext.Provider>)}
test('customer guard',()=>{view('customer');expect(axios.get).not.toHaveBeenCalled()});
test('paid rental charges, pending review and explicit save',async()=>{
 view();await screen.findByText('₹1,000');fireEvent.click(screen.getByText('Review'));
 fireEvent.change(screen.getByLabelText('Booking status'),{target:{value:'Confirmed'}});
 expect(axios.put).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Save status'));
 await screen.findByText(/updated to Confirmed/);
 expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/abc123456/status'),{status:'Confirmed'},expect.anything());
});
test('inventory update preserves gallery and deletion can be cancelled',async()=>{
 view();await screen.findByText('Review');fireEvent.click(screen.getByText('Fleet'));fireEvent.click(screen.getByText('Edit'));
 await act(async()=>{fireEvent.click(screen.getByText('Save changes'));});await waitFor(()=>expect(updateVehicle).toHaveBeenCalledWith('v',expect.objectContaining({images:v.images})));
 fireEvent.click(await screen.findByLabelText('Delete MT-15'));fireEvent.click(screen.getByText('Cancel'));expect(deleteVehicle).not.toHaveBeenCalled();
});
test('booking search and payment settings',async()=>{
 view();await screen.findByText('Review');fireEvent.click(screen.getByText('Bookings'));
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'missing'}});fireEvent.click(screen.getByText('Clear filters'));expect(screen.getAllByText('Review')).toHaveLength(2);
 fireEvent.click(screen.getByText('Payments'));await screen.findByDisplayValue('sample@bank');
});
test('load failure is not empty',async()=>{axios.get.mockRejectedValueOnce(Error());view();await screen.findByText('Retry')});
test('admin landing, site preview and customer navigation are distinct',async()=>{
 const renderRole=role=><ApexContext.Provider value={{user:{role},vehicles:[v],lockedVehicles:{}}}><AppRoutes/></ApexContext.Provider>;
 const app=render(renderRole('customer'));
 expect(screen.getByText('My bookings')).toBeTruthy();
 expect(screen.getByText('Saved')).toBeTruthy();
 expect(screen.queryByText('Admin')).toBeNull();
 app.rerender(renderRole('admin'));
 await screen.findByText('Review');
 expect(screen.queryByText('My bookings')).toBeNull();
 fireEvent.click(screen.getByText('View site'));
 expect(screen.queryByText('Fleet')).toBeNull();
 expect(screen.queryByText('Saved')).toBeNull();
 expect(screen.queryByText('How it works')).toBeNull();
 fireEvent.click(screen.getByText('Back to admin'));
 await screen.findByText('Review');
});
test('daily operations use IST and exclude completed and cancelled returns',async()=>{
 const clock=jest.spyOn(Date,'now').mockReturnValue(Date.parse('2026-12-20T19:00:00Z'));
 try{
  const due={...b,status:'Active (Rented)',endDate:'2026-12-20T18:30:00Z'};
  axios.get.mockResolvedValueOnce({data:[due,{...due,_id:'older1',endDate:'2026-12-20T18:29:59Z'},{...due,_id:'closed',status:'Completed'},{...due,_id:'voided',status:'Cancelled'},{...b,_id:'pickup',status:'Confirmed'}]});
  view();await screen.findAllByText('Review');
  for(const [filter,id] of [['Pick-ups today','#PICKUP'],['Returns today','#123456'],['Overdue returns','#OLDER1']]){
    fireEvent.click(screen.getByText(filter));
    expect(screen.getAllByText('Review')).toHaveLength(1);
    expect(screen.getByText(new RegExp(id))).toBeTruthy();
    fireEvent.click(screen.getByText('Overview'));
  }
 }finally{clock.mockRestore();}
});
