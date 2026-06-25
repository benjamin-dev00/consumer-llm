// app/api/settings/route.js
import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";

const SETTINGS_KEY = "app:global:settings";

export async function GET(req) {
  try {
    const settingsStr = await redis.get(SETTINGS_KEY);
    const settings = settingsStr ? JSON.parse(settingsStr) : {};
    return NextResponse.json(settings);
  } catch (err) {
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    // Only save the fields we want to sync
    const settingsToSave = {
      apiKey: body.apiKey || "",
      model: body.model || "gemini-3.1-pro-preview",
      systemPrompt: body.systemPrompt || "",
    };
    
    await redis.set(SETTINGS_KEY, JSON.stringify(settingsToSave));
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
