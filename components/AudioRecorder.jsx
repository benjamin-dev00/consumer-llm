// components/AudioRecorder.jsx (or wherever your frontend code is)
'use client';
import { useState, useRef } from 'react';
import RecordRTC, { StereoAudioRecorder } from 'recordrtc';

export default function AudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recorderRef = useRef(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Initialize RecordRTC to force standard WAV format
      recorderRef.current = new RecordRTC(stream, {
        type: 'audio',
        mimeType: 'audio/wav',
        recorderType: StereoAudioRecorder,
        desiredSampRate: 16000, // Match Volcengine requirement
        numberOfAudioChannels: 1 // Match Volcengine requirement (Mono)
      });

      recorderRef.current.startRecording();
      setIsRecording(true);
    } catch (error) {
      console.error("Error accessing microphone:", error);
    }
  };

  const stopRecording = () => {
    if (!recorderRef.current) return;

    recorderRef.current.stopRecording(async () => {
      setIsRecording(false);
      
      // Get the recorded WAV file
      const audioBlob = recorderRef.current.getBlob();
      
      // Send to your Next.js backend
      const formData = new FormData();
      formData.append('audio', audioBlob, 'audio.wav');

      try {
        const response = await fetch('/api/asr', {
          method: 'POST',
          body: formData,
        });
        const data = await response.json();
        
        if (data.text) {
          setTranscript(data.text);
        } else {
          console.error("ASR Error:", data.error);
        }
      } catch (error) {
        console.error("Upload error:", error);
      }

      // Stop all tracks to release the microphone
      recorderRef.current.stream.getTracks().forEach(track => track.stop());
    });
  };

  return (
    <div>
      <button 
        onClick={isRecording ? stopRecording : startRecording}
        className="px-4 py-2 bg-blue-500 text-white rounded"
      >
        {isRecording ? "Stop Recording" : "Start Recording"}
      </button>
      <p className="mt-4">Transcript: {transcript}</p>
    </div>
  );
}
