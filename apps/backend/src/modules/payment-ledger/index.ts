import { Module } from "@medusajs/framework/utils";
import PaymentLedgerService from "./service";
export default Module("paymentLedger", { service: PaymentLedgerService });
