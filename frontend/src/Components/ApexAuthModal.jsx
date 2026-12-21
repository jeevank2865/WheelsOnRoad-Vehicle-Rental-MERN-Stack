import React from 'react';
import {Account} from './RentalTools';
export function AuthModal({isOpen,onClose}){
  return isOpen?<Account onClose={onClose}/>:null;
}
