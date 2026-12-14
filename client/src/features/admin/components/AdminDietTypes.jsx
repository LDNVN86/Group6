import { useState } from 'react';
import { useDatabase } from '../../../hooks/useDatabase.js';
import apiClient from '../../../services/apiClient.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';

export default function AdminDietTypes() {
  const { data } = useDatabase();
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const diets = data?.diets || [];

  async function save(remove = false) {
    if (busy || (remove && !window.confirm('Xóa chế độ ăn này?'))) return;
    setBusy(true);
    setError('');
    try {
      const path = '/categories/diet-types';
      if (remove) await apiClient.delete(`${path}/${selected}`);
      else if (selected) await apiClient.patch(`${path}/${selected}`, { name: name.trim() });
      else await apiClient.post(path, { name: name.trim() });
      setSelected('');
      setName('');
      emitSyncEvent('CATEGORY_CHANGED');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-card mt-4 p-3" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <h4>Quản lý chế độ ăn</h4>
      <fieldset disabled={busy} className="d-flex flex-wrap align-items-end gap-2">
        <label>Chế độ ăn
          <select className="form-select" value={selected} onChange={(event) => {
            const id = event.target.value;
            setSelected(id);
            setName(diets.find((diet) => String(diet.diet_type_id) === id)?.name || '');
            setError('');
          }}>
            <option value="">Thêm chế độ ăn mới</option>
            {diets.map((diet) => <option key={diet.diet_type_id} value={diet.diet_type_id}>{diet.name}</option>)}
          </select>
        </label>
        <label>Tên chế độ ăn<input className="form-control" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <button className="btn btn-success" type="submit">{selected ? 'Lưu chế độ ăn' : 'Thêm chế độ ăn'}</button>
        {selected && <button className="btn btn-outline-danger" type="button" onClick={() => save(true)}>Xóa chế độ ăn</button>}
      </fieldset>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </form>
  );
}
