"use client";

import CustomerPicker from "@/features/customers/components/CustomerPicker";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { customerAttached, customerDetached, findCustomerForCart, selectCart } from "../../cartSlice";

/** Step 1 of the sale: find the customer by phone, or create them inline. */
export default function CustomerPanel() {
  const dispatch = useAppDispatch();
  const { customer, customerLookup } = useAppSelector(selectCart);
  return (
    <CustomerPicker
      customer={customer}
      lookup={customerLookup}
      onFind={(phone) => dispatch(findCustomerForCart(phone))}
      onAttach={(c) => dispatch(customerAttached(c))}
      onDetach={() => dispatch(customerDetached())}
    />
  );
}
