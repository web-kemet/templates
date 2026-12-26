import { Module } from "@medusajs/framework/utils";
import MerchantSecurityService from "./service";
import productionSecurityLoader from "./loaders/production-security";
export default Module("merchantSecurity", {
  service: MerchantSecurityService,
  loaders: [productionSecurityLoader],
});
