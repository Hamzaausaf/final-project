document.addEventListener('DOMContentLoaded', () => {
  const encodeTab = document.getElementById('encodeTab');
  const decodeTab = document.getElementById('decodeTab');
  const encodeSection = document.getElementById('encodeSection');
  const decodeSection = document.getElementById('decodeSection');

  encodeTab.onclick = () => switchTab(true);
  decodeTab.onclick = () => switchTab(false);

  function switchTab(isEncode) {
    encodeTab.classList.toggle('active', isEncode);
    decodeTab.classList.toggle('active', !isEncode);
    encodeSection.classList.toggle('hidden', !isEncode);
    decodeSection.classList.toggle('hidden', isEncode);
    encodeSection.classList.toggle('active', isEncode);
    decodeSection.classList.toggle('active', !isEncode);
  }

  const messageInput = document.getElementById('messageInput');
  const charCount = document.getElementById('charCount');
  messageInput.addEventListener('input', () => {
    charCount.textContent = `Characters: ${messageInput.value.length}`;
  });

  document.getElementById('encodeBtn').onclick = async () => {
    const fileInput = document.getElementById('encodeImageInput');
    const password = document.getElementById('encodePassword').value;
    const confirmPassword = document.getElementById('encodeConfirmPassword').value;
    const message = messageInput.value + "\0";

    if (!fileInput.files.length || !message || password !== confirmPassword || password.length < 8) {
      alert('Check all inputs and ensure passwords match and are at least 8 characters.');
      return;
    }

    const image = await createImageBitmap(fileInput.files[0]);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);

    const imgData = ctx.getImageData(0, 0, image.width, image.height);
    const hash = await hashPassword(password);
    const binaryMessage = [...(hash + message)].map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join('');

    if (binaryMessage.length > imgData.data.length / 4) {
      alert('Message too long for this image');
      return;
    }

    for (let i = 0, bit = 0; bit < binaryMessage.length; i += 4) {
      imgData.data[i] = (imgData.data[i] & ~1) | parseInt(binaryMessage[bit++]);
    }

    ctx.putImageData(imgData, 0, 0);
    const blob = await canvas.convertToBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'encoded.png';
    a.click();
  };

  document.getElementById('decodeBtn').onclick = async () => {
    const fileInput = document.getElementById('decodeImageInput');
    const password = document.getElementById('decodePassword').value;
    const output = document.getElementById('decodedMessage');
    if (!fileInput.files.length || !password) {
      alert('Select image and enter password');
      return;
    }

    const image = await createImageBitmap(fileInput.files[0]);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const imgData = ctx.getImageData(0, 0, image.width, image.height);

    let bits = '';
    for (let i = 0; i < imgData.data.length; i += 4) {
      bits += (imgData.data[i] & 1).toString();

      if (bits.length % 8 === 0) {
        const chars = bits.match(/.{1,8}/g).map(b => String.fromCharCode(parseInt(b, 2))).join('');
        if (chars.includes('\0')) {
          const extractedHash = chars.slice(0, 64);
          const message = chars.slice(64).split('\0')[0];
          const realHash = await hashPassword(password);
          output.textContent = realHash === extractedHash ? message : 'Incorrect password or corrupted image.';
          return;
        }
      }
    }

    output.textContent = 'No message found.';
  };

  function hashPassword(password) {
    const enc = new TextEncoder().encode(password);
    return crypto.subtle.digest('SHA-256', enc).then(buf => {
      return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join('');
    });
  }

  document.getElementById('encodeImageInput').addEventListener('change', (e) => previewImage(e, 'encodePreview'));
  document.getElementById('decodeImageInput').addEventListener('change', (e) => previewImage(e, 'decodePreview'));

  function previewImage(event, previewId) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById(previewId).src = reader.result;
    };
    reader.readAsDataURL(file);
  }
});