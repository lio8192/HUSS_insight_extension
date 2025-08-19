// HUSS 백그라운드 서비스 워커 - 네이버 뉴스 클릭베이트 분석기

// 익스텐션 설치 시 초기화
chrome.runtime.onInstalled.addListener(() => {
    console.log('HUSS 뉴스 분석기가 설치되었습니다.');
    
    // 기본 설정 저장
    chrome.storage.local.set({
        analysisHistory: [],
        settings: {
            analysisEnabled: true,
            showPercentage: true
        }
    });
});

// 분석 결과 저장 함수
async function saveAnalysisResult(data) {
    try {
        const result = await chrome.storage.local.get(['analysisHistory']);
        const history = result.analysisHistory || [];
        
        // 최대 50개 기록 유지 (용량 절약)
        if (history.length >= 50) {
            history.shift(); // 가장 오래된 항목 제거
        }
        
        history.push({
            url: data.url,
            newsUrl: data.newsUrl, // 네이버뉴스 URL 저장
            title: data.title,
            clickbaitScore: data.clickbaitScore,
            timestamp: Date.now()
        });
        
        await chrome.storage.local.set({ analysisHistory: history });
        
    } catch (error) {
        console.error('분석 결과 저장 실패:', error);
    }
}

// 설정 조회 함수
async function getSettings() {
    try {
        const result = await chrome.storage.local.get(['settings']);
        return result.settings || {
            analysisEnabled: true,
            showPercentage: true
        };
    } catch (error) {
        console.error('설정 로드 실패:', error);
        return {
            analysisEnabled: true,
            showPercentage: true
        };
    }
}

// API 호출 함수 (CORS 우회를 위해 백그라운드에서 실행) - 디버깅 로그 강화
async function callAnalysisAPI(newsUrl) {
    try {
        console.log('[HUSS API] 요청 시작:', {
            url: 'http://210.119.33.7:4610/predict',
            method: 'POST',
            newsUrl: newsUrl,
            timestamp: new Date().toISOString()
        });

        const requestBody = {
            url: newsUrl
        };
        
        console.log('[HUSS API] 요청 본문:', requestBody);

        const response = await fetch('http://210.119.33.7:4610/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        console.log('[HUSS API] 응답 상태:', {
            status: response.status,
            statusText: response.statusText,
            ok: response.ok,
            headers: Object.fromEntries(response.headers.entries())
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[HUSS API] HTTP 오류 응답:', {
                status: response.status,
                statusText: response.statusText,
                body: errorText
            });
            throw new Error(`API 호출 실패: ${response.status} ${response.statusText}, body: ${errorText}`);
        }

        const result = await response.json();
        
        console.log('[HUSS API] 성공 응답:', {
            data: result,
            dataType: typeof result,
            keys: Object.keys(result || {}),
            timestamp: new Date().toISOString()
        });

        // 응답 데이터 구조 상세 로그
        if (result) {
            console.log('[HUSS API] 응답 데이터 상세:', {
                label: result.label,
                label_name: result.label_name,
                score: result.score,
                probabilities: result.probabilities,
                classes: result.classes,
                used_title: result.used_title,
                used_body: result.used_body ? result.used_body.substring(0, 100) + '...' : null,
                from_url: result.from_url
            });
        }
        
        return {
            success: true,
            data: result
        };
        
    } catch (error) {
        console.error('[HUSS API] 호출 실패:', {
            error: error.message,
            stack: error.stack,
            newsUrl: newsUrl,
            timestamp: new Date().toISOString()
        });
        
        return {
            success: false,
            error: error.message
        };
    }
}

// 메시지 처리 (API 호출 기능 추가)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'analyzeNews':
            // 뉴스 분석 API 호출 (백그라운드에서 실행)
            callAnalysisAPI(request.newsUrl).then(result => {
                sendResponse(result);
            });
            return true; // 비동기 응답
            
        case 'saveAnalysis':
            saveAnalysisResult(request.data);
            sendResponse({ success: true });
            break;
            
        case 'getSettings':
            getSettings().then(settings => {
                sendResponse({ success: true, settings: settings });
            });
            return true; // 비동기 응답
            
        default:
            sendResponse({ error: 'Unknown action' });
    }
}); 