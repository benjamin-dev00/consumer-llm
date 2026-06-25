// app/api/asr/route.js
import { NextResponse } from 'next/server';
import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import zlib from 'zlib';

const API_KEY = process.env.DOUBAO_SPEECH_TO_TXT_API;
const RESOURCE_ID = "volc.seedasr.sauc.duration";
const WS_URL = "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async";

function generateHeader(messageType, specificFlags, serialization, compression) {
  const version = 0b0001;
  const headerSize = 0b0001;
  const byte0 = (version << 4) | headerSize;
  const byte1 = (messageType << 4) | specificFlags;
  const byte2 = (serialization << 4) | compression;
  const byte3 = 0x00;
  return Buffer.from([byte0, byte1, byte2, byte3]);
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get('audio');
    
    if (!audioFile) {
      return NextResponse.json({ error: 'No audio provided' }, { status: 400 });
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const audioData = Buffer.from(arrayBuffer);

    return new Promise((resolve) => {
      let finalResult = "";
      const reqId = uuidv4();
      const headers = {
        "X-Api-Key": API_KEY,
        "X-Api-Resource-Id": RESOURCE_ID,
        "X-Api-Request-Id": reqId,
        "X-Api-Sequence": "-1"
      };

      const ws = new WebSocket(WS_URL, { headers });

      ws.on('open', () => {
        // 1. Send Full Client Request
        const reqJson = {
          user: { uid: "user_123" },
          audio: {
            format: "webm", // Browsers usually record in webm
            codec: "raw",
            rate: 16000,
            bits: 16,
            channel: 1,
            language: "zh-CN"
          },
          request: {
            model_name: "bigmodel",
            enable_nonstream: true
          }
        };

        const reqBytes = Buffer.from(JSON.stringify(reqJson), 'utf-8');
        const reqGzip = zlib.gzipSync(reqBytes);
        const header = generateHeader(1, 0, 1, 1);
        const payloadSize = Buffer.alloc(4);
        payloadSize.writeUInt32BE(reqGzip.length, 0);
        
        ws.send(Buffer.concat([header, payloadSize, reqGzip]));

        // 2. Send Audio Data
        const chunkSize = 3200;
        const totalLen = audioData.length;
        
        for (let i = 0; i < totalLen; i += chunkSize) {
          const chunk = audioData.subarray(i, i + chunkSize);
          const isLast = (i + chunkSize) >= totalLen;
          const chunkGzip = zlib.gzipSync(chunk);
          
          const specificFlags = isLast ? 2 : 0;
          const audioHeader = generateHeader(2, specificFlags, 0, 1);
          const audioPayloadSize = Buffer.alloc(4);
          audioPayloadSize.writeUInt32BE(chunkGzip.length, 0);
          
          ws.send(Buffer.concat([audioHeader, audioPayloadSize, chunkGzip]));
        }
      });

      ws.on('message', (message) => {
        if (message.length < 12) return;
        
        const header = message.subarray(0, 4);
        const messageType = header[1] >> 4;
        
        if (messageType === 15) {
          resolve(NextResponse.json({ error: 'ASR Error' }, { status: 500 }));
          ws.close();
          return;
        }

        const payloadSize = message.readUInt32BE(8);
        let payload = message.subarray(12, 12 + payloadSize);
        
        const compression = header[2] & 0x0F;
        if (compression === 1) {
          payload = zlib.gunzipSync(payload);
        }
        
        try {
          const res = JSON.parse(payload.toString('utf-8'));
          if (res.result && res.result.text) {
            finalResult = res.result.text;
          }
        } catch (e) {}
      });

      ws.on('close', () => {
        resolve(NextResponse.json({ text: finalResult }));
      });

      ws.on('error', () => {
        resolve(NextResponse.json({ error: 'WebSocket Error' }, { status: 500 }));
      });
    });

  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
