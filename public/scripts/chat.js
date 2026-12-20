(() => {
  const form = document.querySelector(".chat-form");
  const button = document.querySelector(".mic-button");
  const input = form && form.querySelector('input[name="question"]');
  const status = document.querySelector(".mic-status");
  if (!form || !button || !input || !status) return;

  const targetRate = 16000;
  const maxSeconds = 60;
  let audioContext;
  let mediaStream;
  let source;
  let processor;
  let silentGain;
  let chunks = [];
  let sampleCount = 0;
  let recordedSampleRate = targetRate;
  let recording = false;

  function setStatus(message) {
    status.textContent = message;
  }

  function setRecording(active) {
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", active ? "Яриаг зогсоох" : "Яриа эхлүүлэх");
    button.title = active ? "Бичлэгийг зогсоох" : "Яриагаар асуулт бичих";
    button.textContent = active ? "⏹️" : "🎙️";
  }

  function releaseAudio() {
    if (processor) {
      processor.onaudioprocess = null;
      processor.disconnect();
      processor = null;
    }
    if (source) {
      source.disconnect();
      source = null;
    }
    if (silentGain) {
      silentGain.disconnect();
      silentGain = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
    if (audioContext) {
      const closingContext = audioContext;
      audioContext = null;
      closingContext.close();
    }
  }

  function toTargetRate(samples, sourceRate) {
    if (sourceRate === targetRate) return samples;
    const outputLength = Math.floor(samples.length * targetRate / sourceRate);
    const output = new Float32Array(outputLength);
    for (let i = 0; i < outputLength; i += 1) {
      const position = i * sourceRate / targetRate;
      const left = Math.floor(position);
      const fraction = position - left;
      const right = Math.min(left + 1, samples.length - 1);
      output[i] = samples[left] * (1 - fraction) + samples[right] * fraction;
    }
    return output;
  }

  function makeWav(samples) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeText = (offset, text) => {
      for (let i = 0; i < text.length; i += 1) {
        view.setUint8(offset + i, text.charCodeAt(i));
      }
    };
    writeText(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeText(8, "WAVE");
    writeText(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i += 1) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
    }
    return new Blob([buffer], { type: "application/octet-stream" });
  }

  async function sendRecording() {
    const audio = new Float32Array(sampleCount);
    let offset = 0;
    chunks.forEach((chunk) => {
      audio.set(chunk, offset);
      offset += chunk.length;
    });
    chunks = [];
    sampleCount = 0;

    const wav = makeWav(toTargetRate(audio, recordedSampleRate));
    if (wav.size < 50000) {
      setStatus("Бичлэг богино байна. Дор хаяж 2 секунд ярьж бичүүлнэ үү.");
      return;
    }

    button.disabled = true;
    setStatus("Яриаг текст болгож байна…");
    try {
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: wav,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Яриаг текст болгож чадсангүй.");
      input.value = result.text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
      setStatus("Текст бэлэн боллоо. Илгээхийн өмнө шалгаарай.");
    } catch (error) {
      setStatus(error.message || "Яриаг текст болгож чадсангүй. Дахин оролдоно уу.");
    } finally {
      button.disabled = false;
    }
  }

  async function stopRecording() {
    if (!recording) return;
    recording = false;
    setRecording(false);
    releaseAudio();
    await sendRecording();
  }

  async function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("Энэ хөтөч микрофон ашиглахыг дэмжихгүй байна.");
      return;
    }
    if (!window.AudioContext && !window.webkitAudioContext) {
      setStatus("Энэ хөтөч аудио бичлэгийг дэмжихгүй байна.");
      return;
    }

    button.disabled = true;
    setStatus("Микрофоны зөвшөөрөл хүлээж байна…");
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      const AudioContextType = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContextType();
      await audioContext.resume();
      recordedSampleRate = audioContext.sampleRate;
      source = audioContext.createMediaStreamSource(mediaStream);
      processor = audioContext.createScriptProcessor(4096, 1, 1);
      silentGain = audioContext.createGain();
      silentGain.gain.value = 0;
      chunks = [];
      sampleCount = 0;
      recording = true;

      processor.onaudioprocess = (event) => {
        if (!recording) return;
        const samples = new Float32Array(event.inputBuffer.getChannelData(0));
        chunks.push(samples);
        sampleCount += samples.length;
        if (sampleCount >= audioContext.sampleRate * maxSeconds) {
          stopRecording();
        }
      };
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioContext.destination);
      setRecording(true);
      setStatus("Бичиж байна… Дуусгаад микрофоны товчийг дахин дарна уу. (Дээд тал нь 60 секунд)");
    } catch (error) {
      releaseAudio();
      setStatus(error.name === "NotAllowedError"
        ? "Микрофон ашиглах зөвшөөрөл өгнө үү."
        : "Микрофон эхлүүлж чадсангүй. Төхөөрөмжийн тохиргоогоо шалгана уу.");
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener("click", () => {
    if (recording) stopRecording();
    else startRecording();
  });
})();
