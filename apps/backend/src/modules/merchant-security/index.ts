import { Module } from "@medusajs/framework/utils";
import MerchantSecurityService from "./service";
export default Module("merchantSecurity", { service: MerchantSecurityService });
