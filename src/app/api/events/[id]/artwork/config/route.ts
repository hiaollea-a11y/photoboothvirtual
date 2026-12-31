import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isConfiguredAdmin } from "@/lib/supabase/admin";
const schema=z.object({layout:z.enum(["one","two","three"]),slot:z.object({x:z.number().int().min(0).max(1080),y:z.number().int().min(0).max(1920),w:z.number().int().min(1).max(1080),h:z.number().int().min(1).max(1920)}),textY:z.number().int().min(0).max(1920)});
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await createClient(), admin=createAdminClient(); if(!session||!admin)return NextResponse.json({error:"Service unavailable"},{status:503});
 const {data:{user}}=await session.auth.getUser(); if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params; const {data:event}=await session.from("events").select("id,organization_id,settings").eq("id",id).maybeSingle(); if(!event)return NextResponse.json({error:"Event not found"},{status:404});
 const {data:membership}=await session.from("memberships").select("role").eq("user_id",user.id).eq("organization_id",event.organization_id).in("role",["owner","admin"]).maybeSingle();
 if(!membership&&!isConfiguredAdmin(user.email))return NextResponse.json({error:"Forbidden"},{status:403});
 const {data:order}=await admin.from("event_orders").select("addon_items,status").eq("event_id",id).maybeSingle();
 const enabled=Array.isArray(order?.addon_items)&&order.addon_items.some((x:{addon_key?:string;quantity?:number})=>x.addon_key==="custom_frame"&&Number(x.quantity||0)>0)&&["paid","active"].includes(order?.status||"");
 if(!enabled&&!isConfiguredAdmin(user.email))return NextResponse.json({error:"Custom artwork add-on required"},{status:403});
 try{const body=schema.parse(await request.json());const settings=(event.settings||{}) as Record<string,unknown>;const artworks=(settings.custom_artworks||{}) as Record<string,unknown>;const current=(artworks[body.layout]||{}) as Record<string,unknown>;const next={...settings,custom_artworks:{...artworks,[body.layout]:{...current,slot:body.slot,text_y:body.textY}}};const {error}=await admin.from("events").update({settings:next,updated_at:new Date().toISOString()}).eq("id",id);if(error)throw error;return NextResponse.json({success:true});}catch{return NextResponse.json({error:"Invalid artwork configuration"},{status:400});}
}