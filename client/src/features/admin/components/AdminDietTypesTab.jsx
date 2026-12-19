// client/src/features/admin/components/AdminDietTypesTab.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner, Table } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import { emitSyncEvent, subscribeSyncEvent } from '../../../utils/syncEvents.js';

const EMPTY_FORM = { name: '', description: '' };

const countsOf = (item) => item?._count ?? { recipes: 0, health_profiles: 0, restaurants: 0 };

function usageOf(item) {
  const counts = countsOf(item);
  return {
    recipes: counts.recipes ?? 0,
    healthProfiles: counts.health_profiles ?? 0,
    restaurants: counts.restaurants ?? 0,
  };
}

function isUsed(item) {
  const usage = usageOf(item);
  return usage.recipes + usage.healthProfiles + usage.restaurants > 0;
}

function usageMessage(item) {
  const usage = usageOf(item);
  return `Không thể xóa "${item.name}" vì đang được ${usage.recipes} công thức, `
    + `${usage.healthProfiles} hồ sơ sức khỏe và ${usage.restaurants} quán ăn sử dụng.`;
}

export default function AdminDietTypesTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingId, setPendingId] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [mode, setMode] = useState('CREATE');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getDietTypes();
      setItems(res.data || []);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách chế độ ăn');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => subscribeSyncEvent('DIET_TYPE_CHANGED', fetchItems), [fetchItems]);

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword)
        || (item.description ?? '').toLowerCase().includes(keyword),
    );
  }, [items, search]);

  const openCreate = () => {
    setMode('CREATE');
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (item) => {
    setMode('EDIT');
    setEditing(item);
    setForm({ name: item.name, description: item.description ?? '' });
    setFormError('');
    setShowModal(true);
  };

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    if (name.length < 2) {
      setFormError('Tên chế độ ăn cần ít nhất 2 ký tự.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = { name, description: form.description.trim() || null };
      if (mode === 'CREATE') {
        await adminService.createDietType(payload);
        setNotice(`Đã tạo chế độ ăn "${name}".`);
      } else {
        await adminService.updateDietType(editing.diet_type_id, payload);
        setNotice(`Đã cập nhật chế độ ăn thành "${name}".`);
      }
      setShowModal(false);
      emitSyncEvent('DIET_TYPE_CHANGED');
      await fetchItems();
    } catch (err) {
      setFormError(err.message || 'Không thể lưu chế độ ăn.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    setNotice('');
    setActionError('');
    if (isUsed(item)) {
      setActionError(usageMessage(item));
      return;
    }
    if (!window.confirm(`Bạn có chắc muốn xóa chế độ ăn "${item.name}"?`)) return;
    setPendingId(item.diet_type_id);
    try {
      await adminService.deleteDietType(item.diet_type_id);
      setNotice(`Đã xóa chế độ ăn "${item.name}".`);
      emitSyncEvent('DIET_TYPE_CHANGED');
      await fetchItems();
    } catch (err) {
      setActionError(err.message || 'Không thể xóa chế độ ăn.');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="fw-bold mb-1 text-dark">Quản Lý Chế Độ Ăn Chay</h4>
          <p className="text-muted small mb-0">
            Mỗi chế độ ăn (DietType) gắn với công thức, quán ăn và hồ sơ sức khỏe của thành viên
          </p>
        </div>
        <Button variant="success" size="sm" className="rounded-3 px-3 fw-medium" onClick={openCreate}>
          <i className="bi bi-plus-lg me-1" /> Thêm chế độ ăn
        </Button>
      </div>

      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice('')} className="py-2 small rounded-3">
          <i className="bi bi-check-circle-fill me-2" />{notice}
        </Alert>
      )}
      {actionError && (
        <Alert variant="warning" dismissible onClose={() => setActionError('')} className="py-2 small rounded-3">
          <i className="bi bi-exclamation-triangle-fill me-2" />{actionError}
        </Alert>
      )}

      <div className="admin-card mb-3 p-3">
        <Form.Control
          size="sm"
          className="rounded-3"
          type="search"
          aria-label="Tìm kiếm chế độ ăn"
          placeholder="Tìm theo tên hoặc mô tả..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="mt-2 text-muted small">Đang nạp danh sách chế độ ăn...</p>
        </div>
      ) : error ? (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center rounded-3">
          <span><i className="bi bi-exclamation-triangle me-2" />{error}</span>
          <Button variant="outline-danger" size="sm" onClick={fetchItems}>Thử lại</Button>
        </Alert>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-5 border rounded-4 bg-light">
          <i className="bi bi-egg-fried text-muted display-4" />
          <p className="mt-2 text-muted">Chưa có chế độ ăn nào phù hợp</p>
          <Button variant="success" size="sm" className="rounded-3" onClick={openCreate}>Tạo chế độ ăn</Button>
        </div>
      ) : (
        <div className="admin-card overflow-hidden">
          <Table responsive hover className="mb-0 align-middle admin-table">
            <thead>
              <tr>
                <th className="ps-3" style={{ width: 70 }}>STT</th>
                <th>Tên chế độ ăn</th>
                <th>Mô tả</th>
                <th>Đang sử dụng</th>
                <th className="text-end pe-3">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, index) => {
                const usage = usageOf(item);
                const used = isUsed(item);
                return (
                  <tr key={item.diet_type_id}>
                    <td className="ps-3 text-muted">{index + 1}</td>
                    <td>
                      <div className="fw-semibold text-dark">{item.name}</div>
                      <div className="text-muted small">#{item.diet_type_id}</div>
                    </td>
                    <td className="text-muted small">{item.description || '—'}</td>
                    <td className="small">
                      <span className={`cx-badge ${used ? 'cx-badge-locked' : 'cx-badge-active'}`}>
                        {used ? 'Đang sử dụng' : 'Chưa sử dụng'}
                      </span>
                      <div className="text-muted mt-1">
                        {usage.recipes} công thức · {usage.healthProfiles} hồ sơ · {usage.restaurants} quán ăn
                      </div>
                    </td>
                    <td className="text-end pe-3">
                      <Button
                        variant="outline-primary"
                        size="sm"
                        className="me-1 rounded-3"
                        onClick={() => openEdit(item)}
                        title="Sửa chế độ ăn"
                      >
                        <i className="bi bi-pencil-square" />
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        className="rounded-3"
                        disabled={pendingId === item.diet_type_id}
                        onClick={() => remove(item)}
                        title={used ? 'Chế độ ăn đang được sử dụng nên không thể xóa' : 'Xóa chế độ ăn'}
                      >
                        {pendingId === item.diet_type_id
                          ? <Spinner as="span" size="sm" animation="border" aria-label="Đang xóa" />
                          : <i className="bi bi-trash" />}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={save} noValidate>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {mode === 'CREATE' ? 'Thêm Chế Độ Ăn Mới' : 'Cập Nhật Chế Độ Ăn'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <Alert variant="danger" className="py-2 small rounded-3">{formError}</Alert>}
            <Form.Group className="mb-3" controlId="dietTypeName">
              <Form.Label className="small fw-semibold">Tên chế độ ăn</Form.Label>
              <Form.Control
                autoFocus
                className="rounded-3"
                maxLength={100}
                placeholder="Ví dụ: Thuần chay (Vegan)"
                value={form.name}
                onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
                required
              />
            </Form.Group>
            <Form.Group controlId="dietTypeDescription">
              <Form.Label className="small fw-semibold">Mô tả</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                className="rounded-3"
                maxLength={500}
                placeholder="Mô tả ngắn về chế độ ăn này (không bắt buộc)"
                value={form.description}
                onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" className="rounded-3" onClick={() => setShowModal(false)}>
              Hủy
            </Button>
            <Button variant="success" size="sm" className="rounded-3" type="submit" disabled={saving}>
              {saving ? <Spinner as="span" size="sm" animation="border" className="me-1" /> : null}
              {mode === 'CREATE' ? 'Tạo chế độ ăn' : 'Lưu thay đổi'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
