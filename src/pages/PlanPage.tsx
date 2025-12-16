import React, { useState } from 'react';
import axios from 'axios';
import '../styles/PlanPage.css';

// 상품 데이터 타입
interface ProductData {
  id: string; // 리스트 관리를 위한 고유 ID
  title: string;
  image: string;
  price: number;
  url: string;
}

const PlanPage: React.FC = () => {
  const [url, setUrl] = useState('');
  const [products, setProducts] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 상품 추가 함수
  const handleAddProduct = async () => {
    if (!url) return;
    
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post('http://localhost:5003/api/scrape', { url });
      
      const newProduct: ProductData = {
        id: Date.now().toString(), // 임시 ID 생성
        ...response.data
      };

      // 기존 리스트에 새 상품 추가
      setProducts((prev) => [newProduct, ...prev]);
      setUrl(''); // 입력창 초기화
    } catch (err) {
      console.error(err);
      setError('상품 정보를 가져오지 못했습니다. URL을 확인해주세요.');
    } finally {
      setLoading(false);
    }
  };

  // 상품 삭제 함수
  const handleRemoveProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  // 엔터키 입력 처리
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleAddProduct();
  };

  // 총액 계산
  const totalPrice = products.reduce((sum, item) => sum + item.price, 0);

  return (
    <div className="plan-page-container">
      {/* [왼쪽] 입력 및 리스트 섹션 */}
      <section className="left-section">
        <h2 className="section-title">상품 추가</h2>
        
        {/* URL 입력 박스 */}
        <div className="input-box">
          <span className="input-label">쇼핑몰 URL 입력</span>
          <div className="input-row">
            <input 
              type="text" 
              className="url-input"
              placeholder="예: https://smartstore.naver.com/..." 
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button className="add-btn" onClick={handleAddProduct} disabled={loading}>
              {loading ? '불러오는 중..' : '추가하기'}
            </button>
          </div>
          {error && <p className="error-text">{error}</p>}
        </div>

        <h2 className="section-title">
          포함된 상품 <span style={{color: '#4F46E5', fontSize: '18px'}}>({products.length})</span>
        </h2>

        {/* 상품 리스트 */}
        <div className="product-list">
          {products.length === 0 ? (
            <div className="empty-state">
              <p>아직 추가된 상품이 없습니다.</p>
              <p style={{fontSize: '13px', marginTop: '5px'}}>위 입력창에 URL을 넣고 추가해보세요!</p>
            </div>
          ) : (
            products.map((item) => (
              <div key={item.id} className="product-item">
                <div className="item-image">
                  <img src={item.image} alt={item.title} />
                </div>
                <div className="item-info">
                  <h3 className="item-title">{item.title}</h3>
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="item-link">
                    {new URL(item.url).hostname} ↗
                  </a>
                  <div className="item-price">
                    {item.price > 0 ? `${item.price.toLocaleString()}원` : '가격 정보 없음'}
                  </div>
                </div>
                <button 
                  className="delete-btn" 
                  onClick={() => handleRemoveProduct(item.id)}
                  title="삭제"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* [오른쪽] 결제 요약 (Sticky) */}
      <section className="right-section sticky-box">
        <div className="summary-box">
          <h2 className="section-title">견적 요약</h2>
          
          <div className="summary-row">
            <span>총 상품 수</span>
            <span>{products.length}개</span>
          </div>
          
          <div className="summary-row">
            <span>배송비 (예상)</span>
            <span>{products.length > 0 ? '3,000원' : '0원'}</span>
          </div>

          <div className="summary-row total">
            <span>총 예상 금액</span>
            <span>
              {(totalPrice + (products.length > 0 ? 3000 : 0)).toLocaleString()}원
            </span>
          </div>

          <button className="save-btn" disabled={products.length === 0}>
            계획서 저장하기
          </button>
        </div>
      </section>
    </div>
  );
};

export default PlanPage;