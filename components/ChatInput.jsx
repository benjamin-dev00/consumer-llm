// components/ChatInput.jsx
import { useState, useRef } from "react";
import { Button, Form, InputGroup, Spinner } from "react-bootstrap";

export default function ChatInput({ onSend }) {
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState("");
  
  const textareaRef = useRef(null);
  
  // Refs for Web Audio & WebSocket
  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);
  const streamRef = useRef(null);

  // === FIX: Memory for text that was already in the input box before recording started ===
  const baseTextRef = useRef(""); 

  const submitMessage = () => {
    if (!input.trim()) return;
    onSend(input);
    setInput("");
    baseTextRef.current = ""; // Clear memory after sending
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  // --- Real-time Voice Streaming Logic ---
  const startRecording = async (e) => {
    e.preventDefault();
    try {
      // Remember what is already typed in the box before we start speaking
      baseTextRef.current = input; 

      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // === FIX: Use Environment Variable for Vercel -> Render connection ===
      const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://${location.hostname}:3001`;
      wsRef.current = new WebSocket(wsUrl);
      wsRef.current.binaryType = 'arraybuffer';

      wsRef.current.onopen = () => {
        setIsRecording(true);
        setStatusText("Listening...");
      };

      wsRef.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.text !== undefined) {
          // === FIX: Replace the stream instead of infinitely adding to it ===
          setInput(baseTextRef.current + data.text); 
        } else if (data.error) {
          console.error("ASR Error:", data.error);
        }
      };

      wsRef.current.onerror = (err) => {
        console.error("WebSocket error:", err);
      };

      // Set up Web Audio API to capture raw PCM
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      sourceRef.current = audioContextRef.current.createMediaStreamSource(streamRef.current);
      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

      processorRef.current.onaudioprocess = (e) => {
        const inputBuffer = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputBuffer.length);
        for (let i = 0; i < inputBuffer.length; i++) {
          let s = Math.max(-1, Math.min(1, inputBuffer[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(pcm16.buffer);
        }
      };

      sourceRef.current.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);

    } catch (err) {
      console.error("Microphone access denied or setup failed:", err);
    }
  };

  const stopRecording = (e) => {
    e.preventDefault();
    if (!isRecording) return;
    
    setIsRecording(false);
    setStatusText("Processing...");
    setIsProcessing(true);

    // Stop audio capture
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
    }
    if (sourceRef.current) sourceRef.current.disconnect();
    if (audioContextRef.current) audioContextRef.current.close();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    // Send STOP signal to backend to get the final chunk processed
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send('STOP');
      
      // Allow a brief moment for final text to arrive before closing
      setTimeout(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.close();
        }
        setIsProcessing(false);
        setStatusText("");
        
        // Update base text so if we record AGAIN without sending, it appends properly
        // Note: Since setInput is async, we grab the latest text value from the DOM directly or rely on the next onChange
        if (textareaRef.current) {
          baseTextRef.current = textareaRef.current.value;
        }
      }, 1500);
    } else {
      setIsProcessing(false);
    }
  };

  return (
    <InputGroup>
      <Button 
        variant={isRecording ? "danger" : "secondary"}
        onMouseDown={startRecording}
        onMouseUp={stopRecording}
        onTouchStart={startRecording}
        onTouchEnd={stopRecording}
        disabled={isProcessing && !isRecording}
        className="px-3"
      >
        {isProcessing ? <Spinner size="sm" /> : (isRecording ? "Listening..." : "🎤")}
      </Button>

      <Form.Control
        ref={textareaRef}
        as="textarea"
        rows={1}
        className="shadow-none border-secondary fs-5"
        autoFocus
        style={{ resize: "none", maxHeight: "200px", overflowY: "auto" }}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          // === FIX: Update memory when user types manually ===
          baseTextRef.current = e.target.value; 
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onKeyDown={handleKeyDown}
        placeholder={isRecording ? statusText : "Type or hold 🎤 to speak..."}
        disabled={isRecording || isProcessing}
      />
      <Button variant="primary" className="px-3 px-md-4 fw-bold" onClick={submitMessage}>
        发送
      </Button>
    </InputGroup>
  );
}
