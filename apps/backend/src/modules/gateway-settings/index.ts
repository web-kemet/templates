import { Module } from "@medusajs/framework/utils";
import GatewaySettingsService from "./service";
export default Module("gatewaySettings", { service: GatewaySettingsService });
