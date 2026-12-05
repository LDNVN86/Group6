import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

export default function AdminCategoriesTab() {
  const { refreshTick } = useDatabase();
  const [categories, setCategories] = useState([]);
  const [dietTypes, setDietTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Category modal state
  const [catModal, setCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catName, setCatName] = useState('');

  // DietType modal state
  const [dietModal, setDietModal] = useState(false);
  const [editingDiet, setEditingDiet] = useState(null);
  const [dietForm, setDietForm] = useState({ name: '', description: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cats, diets] = await Promise.all([
        adminApi.listCategories(),
        adminApi.listDietTypes(),
      ]);
      setCategories(cats);
      setDietTypes(diets);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTick]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingCat) {
        await adminApi.updateCategory(editingCat.category_id, { name: catName });
        setFeedback(`Đã cập nhật danh mục #${editingCat.category_id}`);
      } else {
        await adminApi.createCategory({ name: catName });
        setFeedback('Đã tạo danh mục công thức mới');
      }
      setCatModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Xóa danh mục "${cat.name}"?`)) return;
    try {
      await adminApi.deleteCategory(cat.category_id);
      setFeedback(`Đã xóa danh mục "${cat.name}"`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveDiet = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingDiet) {
        await adminApi.updateDietType(editingDiet.diet_type_id, dietForm);
        setFeedback(`Đã cập nhật chế độ ăn #${editingDiet.diet_type_id}`);
      } else {
        await adminApi.createDietType(dietForm);
        setFeedback('Đã thêm loại chế độ ăn mới');
      }
      setDietModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDiet = async (diet) => {
    if (!window.confirm(`Xóa chế độ ăn "${diet.name}"?`)) return;
    try {
      await adminApi.deleteDietType(diet.diet_type_id);
      setFeedback(`Đã xóa chế độ ăn "${diet.name}"`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="mb-3">
        <h5 className="fw-bold mb-0">Danh mục món & Chế độ ăn chay</h5>
        <div className="text-muted small">
          Quản lý phân loại công thức nấu ăn (Categories) và loại thực phẩm / chế độ ăn (Diet Types).
        </div>
      </div>

      {feedback && (
        <Alert variant="success" dismissible onClose={() => setFeedback('')} className="py-2 small">
          {feedback}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')} className="py-2 small">
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-4">
          <Spinner animation="border" variant="success" size="sm" />
        </div>
      ) : (
        <Row className="g-4">
          <Col xs={12} xl={6}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">
                <i className="bi bi-tags text-success me-1" /> Danh mục công thức ({categories.length})
              </h6>
              <Button
                size="sm"
                variant="success"
                onClick={() => {
                  setEditingCat(null);
                  setCatName('');
                  setCatModal(true);
                }}
              >
                <i className="bi bi-plus-lg me-1" /> Thêm
              </Button>
            </div>
            <Table hover size="sm" className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên danh mục</th>
                  <th>Bài / Công thức</th>
                  <th className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.category_id}>
                    <td>#{cat.category_id}</td>
                    <td className="fw-medium">{cat.name}</td>
                    <td>
                      <Badge bg="light" text="dark" className="border">
                        {cat._count?.post_categories ?? 0} bài • {cat._count?.recipes ?? 0} món
                      </Badge>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <Button
                          size="sm"
                          variant="outline-primary"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatName(cat.name);
                            setCatModal(true);
                          }}
                        >
                          <i className="bi bi-pencil" />
                        </Button>
                        <Button size="sm" variant="outline-danger" onClick={() => handleDeleteCategory(cat)}>
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Col>

          <Col xs={12} xl={6}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">
                <i className="bi bi-flower2 text-success me-1" /> Loại chế độ ăn ({dietTypes.length})
              </h6>
              <Button
                size="sm"
                variant="success"
                onClick={() => {
                  setEditingDiet(null);
                  setDietForm({ name: '', description: '' });
                  setDietModal(true);
                }}
              >
                <i className="bi bi-plus-lg me-1" /> Thêm
              </Button>
            </div>
            <Table hover size="sm" className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên & Mô tả</th>
                  <th className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {dietTypes.map((d) => (
                  <tr key={d.diet_type_id}>
                    <td>#{d.diet_type_id}</td>
                    <td>
                      <div className="fw-medium">{d.name}</div>
                      <div className="text-muted small">{d.description || '—'}</div>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <Button
                          size="sm"
                          variant="outline-primary"
                          onClick={() => {
                            setEditingDiet(d);
                            setDietForm({ name: d.name, description: d.description || '' });
                            setDietModal(true);
                          }}
                        >
                          <i className="bi bi-pencil" />
                        </Button>
                        <Button size="sm" variant="outline-danger" onClick={() => handleDeleteDiet(d)}>
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Col>
        </Row>
      )}

      <Modal show={catModal} onHide={() => setCatModal(false)} centered>
        <Form onSubmit={handleSaveCategory}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editingCat ? `Sửa danh mục #${editingCat.category_id}` : 'Thêm danh mục công thức'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Label className="small fw-semibold">Tên danh mục</Form.Label>
            <Form.Control required value={catName} onChange={(e) => setCatName(e.target.value)} />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setCatModal(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Lưu</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={dietModal} onHide={() => setDietModal(false)} centered>
        <Form onSubmit={handleSaveDiet}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editingDiet ? `Sửa chế độ ăn #${editingDiet.diet_type_id}` : 'Thêm loại chế độ ăn'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Form.Group>
              <Form.Label className="small fw-semibold">Tên chế độ ăn</Form.Label>
              <Form.Control
                required
                value={dietForm.name}
                onChange={(e) => setDietForm({ ...dietForm, name: e.target.value })}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Mô tả</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={dietForm.description}
                onChange={(e) => setDietForm({ ...dietForm, description: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setDietModal(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Lưu</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
