import { useRef, useState } from 'react';
import { Alert, Button, Spinner } from 'react-bootstrap';

import { authService } from '../../../services/authService.js';
import { getSession, setSession } from '../../../utils/session.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';
import { MAX_IMAGE_BYTES } from '../../../utils/postAttachments.js';
const AVATAR_SIZE = 320;

function storageKey(userId) {
  return `chayxanh-profile-avatar-${userId}`;
}

function readAvatar(userId) {
  try { return localStorage.getItem(storageKey(userId)) || ''; }
  catch { return ''; }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không thể đọc ảnh này. Hãy thử chọn ảnh khác.')); };
    image.src = url;
  });
}

async function compressAvatar(file) {
  if (!file.type.startsWith('image/')) throw new Error('Vui lòng chọn tệp ảnh.');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Ảnh tối đa 10 GB.');
  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  const side = Math.min(image.width, image.height);
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function ProfileAvatar({ userId, name, initialAvatar }) {
  const input = useRef(null);
  const [avatar, setAvatar] = useState(() => initialAvatar || readAvatar(userId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function saveAvatar(file) {
    setBusy(true);
    setError('');
    try {
      const image = file ? await compressAvatar(file) : null;
      if (getSession()?.user?.user_id !== userId) return;
      await authService.updateMe({ avatar: image });
      const session = getSession();
      if (session?.user?.user_id !== userId) return;
      try { localStorage.removeItem(storageKey(userId)); } catch { /* Legacy storage unavailable. */ }
      setSession({ ...session, user: { ...session.user, avatar: image } });
      setAvatar(image);
      emitSyncEvent('USER_CHANGED', { userId });
    } catch (failure) {
      setError(failure.message || 'Không thể cập nhật ảnh đại diện.');
    } finally {
      setBusy(false);
    }
  }

  function selectAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) saveAvatar(file);
  }

  return <div className="cx-profile-avatar-wrap"><div className="cx-profile-avatar" aria-label={`Ảnh đại diện của ${name || 'bạn'}`}>{avatar ? <img src={avatar} alt="Ảnh đại diện" /> : <span aria-hidden="true">{name?.trim()?.slice(0, 1)?.toLocaleUpperCase('vi') || <i className="bi bi-person-fill" />}</span>}</div><div className="cx-profile-avatar-actions"><strong>Ảnh đại diện</strong><span>Ảnh tối đa 10 GB, được cắt vuông và lưu vào tài khoản.</span><div><Button type="button" size="sm" variant="outline-success" disabled={busy} onClick={() => input.current?.click()}>{busy ? <><Spinner size="sm" animation="border" className="me-1" />Đang cập nhật…</> : 'Thay ảnh'}</Button>{avatar && <Button type="button" size="sm" variant="link" className="text-secondary" disabled={busy} onClick={() => saveAvatar(null)}>Xóa ảnh</Button>}</div><input ref={input} className="visually-hidden" type="file" accept="image/*" onChange={selectAvatar} aria-label="Chọn ảnh đại diện" />{error && <Alert variant="danger" className="small py-1 px-2 mt-2 mb-0">{error}</Alert>}</div></div>;
}
