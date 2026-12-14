// D:/SWP391/SWP391/client/src/pages/FoodScanner.jsx
import { useState } from 'react';
import { Alert, Card, Container, Nav } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router';
import { useDatabase } from '../hooks/useDatabase.js';
import AiGenerationHistory from '../features/aiHistory/components/AiGenerationHistory.jsx';
import FoodScannerInputs from '../features/foodScanner/components/FoodScannerInputs.jsx';
import FoodScannerResults from '../features/foodScanner/components/FoodScannerResults.jsx';
import ScanDiaryDialog from '../features/foodScanner/components/ScanDiaryDialog.jsx';
import FridgeRecognitionPanel from '../features/foodScanner/components/FridgeRecognitionPanel.jsx';
import { useFoodScanner } from '../features/foodScanner/hooks/useFoodScanner.js';
import { resolveScannerAllergies } from '../utils/foodScanner.js';

function FoodScannerWorkspace({ data, user, userId, defaultDietId }) {
  const [activeMode, setActiveMode] = useState('label');
  const [dietOverride, setDietOverride] = useState(null);
  const dietId = dietOverride ?? defaultDietId;
  const [savingResult, setSavingResult] = useState(null);
  const [savedResult, setSavedResult] = useState(null);
  const allergies = resolveScannerAllergies(user, data?.ingredients);
  const allergyError = allergies.incomplete ? 'Không thể xác định đầy đủ dị ứng đã lưu. Vui lòng tải lại hồ sơ trước khi quét ảnh.' : '';
  const scanner = useFoodScanner(dietId, allergies.names, allergyError);
  function restore(record) {
    scanner.restore(record);
    setSavedResult(null);
    setActiveMode('label');
  }
  return (
    <Container as="main" className="cx-scanner-page flex-grow-1 py-4">
      <Card as="section" body className="cx-scanner-card shadow-sm border-0 p-sm-3" aria-labelledby="scanner-title">
        <h1 id="scanner-title" className="h3 text-success fw-bold">Giám Định Món &amp; Nhận Diện Nguyên Liệu Chay</h1>
        <p className="text-muted">
          Kiểm tra nhãn/món ăn theo chế độ chay hoặc chụp ảnh tủ lạnh để nhận diện nguyên liệu, đánh giá độ tươi và gợi ý món nấu ngay.
        </p>

        <Nav
          variant="pills"
          className="bg-light p-1 rounded-3 mb-4 gap-1"
          activeKey={activeMode}
          onSelect={(key) => key && setActiveMode(key)}
        >
          <Nav.Item>
            <Nav.Link eventKey="label" className="small fw-semibold">
              <i className="bi bi-shield-check me-1" aria-hidden="true" />
              Giám định món &amp; Quét nhãn
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="fridge" className="small fw-semibold">
              <i className="bi bi-camera-fill me-1" aria-hidden="true" />
              Nhận diện nguyên liệu &amp; Độ tươi (Tủ lạnh)
            </Nav.Link>
          </Nav.Item>
        </Nav>

        {activeMode === 'label' ? (
          <>
            <FoodScannerInputs scanner={scanner} dietOptions={data?.diets || []} diet={{ id: dietId, onChange: setDietOverride }} />
            {savedResult && savedResult === scanner.result && (
              <Alert variant="success" className="mt-3">
                Đã lưu món ăn vào nhật ký. <Link to="/nhat-ky">Xem nhật ký</Link>
              </Alert>
            )}
            <FoodScannerResults
              result={scanner.result}
              textResult={scanner.textResult}
              onSave={() => {
                setSavingResult(scanner.result);
                setSavedResult(null);
              }}
            />
            {savingResult && savingResult === scanner.result && (
              <ScanDiaryDialog
                result={scanner.result}
                userId={userId}
                onClose={() => setSavingResult(null)}
                onSaved={() => {
                  setSavingResult(null);
                  setSavedResult(scanner.result);
                }}
              />
            )}
            <h2 className="h5 mt-4">Lịch sử quét món ăn</h2>
            <AiGenerationHistory key={scanner.historyVersion} userId={userId} type="FOOD_SCAN" onSelect={restore} />
          </>
        ) : (
          <FridgeRecognitionPanel
            diets={data?.diets || []}
            ingredients={data?.ingredients || []}
            recipes={data?.recipes || []}
            defaultDietId={dietId}
          />
        )}
      </Card>
    </Container>
  );
}

export default function FoodScanner() {
  const { data, user } = useDatabase();
  const { diet } = useOutletContext() || {};
  const userId = user?.user_id;
  return (
    <FoodScannerWorkspace
      key={userId || 'guest'}
      data={data}
      user={user}
      userId={userId}
      defaultDietId={diet?.diet_type_id ?? 1}
    />
  );
}
