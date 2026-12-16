// D:/SWP391/SWP391/client/src/features/diet/hooks/useDietSelection.js
import { useState } from 'react';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { authService } from '../../../services/authService.js';
import { getSession, getSessionSnapshot, setSession } from '../../../utils/session.js';
import { getSavedDiet, saveDiet } from '../../../utils/dietSelection.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';

async function persistAccountDiet(selection, snapshot) {
  const result = await authService.updateMe({ health_profile: { diet_type_id: selection.diet_type_id } });
  if (getSessionSnapshot().identityRevision !== snapshot.identityRevision) return false;
  const user = result?.data?.user || result?.user;
  if (user?.user_id !== snapshot.userId || user.health_profile?.diet_type_id !== selection.diet_type_id) {
    throw new Error('Chưa xác nhận được kiểu ăn chay đã lưu. Vui lòng thử lại.');
  }
  setSession({ ...getSession(), user });
  emitSyncEvent('USER_CHANGED', { userId: user.user_id });
  return true;
}

export function useDietSelection(options) {
  const { user, data } = useDatabase();
  const [guestDiet, setGuestDiet] = useState(() => getSavedDiet(options));
  // Lựa chọn không có trong bảng diet_types (ví dụ "Tham khảo thêm") chỉ lưu trên trình duyệt.
  const [localChoice, setLocalChoice] = useState(null);
  const isStoredDiet = (selection) => (data?.diets || []).some((item) => item.diet_type_id === selection.diet_type_id);
  const [pickerIdentity, setPickerIdentity] = useState(null);
  const snapshot = getSessionSnapshot();
  const accountDiet = user && localChoice?.userId === user.user_id
    ? localChoice.diet
    : options.find((item) => item.diet_type_id === user?.health_profile?.diet_type_id);
  const diet = user ? accountDiet : guestDiet;

  async function confirm(selection) {
    if ((user?.user_id ?? null) !== snapshot.userId || getSessionSnapshot().identityRevision !== snapshot.identityRevision) return false;
    if (user && isStoredDiet(selection)) {
      if (!await persistAccountDiet(selection, snapshot)) return false;
      setLocalChoice(null);
    } else if (user) {
      setLocalChoice({ userId: user.user_id, diet: selection });
    }
    if (!user) {
      saveDiet(selection, options);
      setGuestDiet(selection);
    }
    setPickerIdentity(null);
    return true;
  }

  return {
    diet,
    confirm,
    identityRevision: snapshot.identityRevision,
    pickerOpen: pickerIdentity === snapshot.identityRevision,
    openPicker: () => setPickerIdentity(snapshot.identityRevision),
    closePicker: () => setPickerIdentity(null),
  };
}
