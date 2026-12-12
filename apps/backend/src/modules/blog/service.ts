import { MedusaService } from "@medusajs/framework/utils";
import { BlogPost } from "./models/blog-post";
export default class BlogModuleService extends MedusaService({ BlogPost }) {}
