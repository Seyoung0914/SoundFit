const ccs8SensitivityDb=96;
const inventoryNominalPowerW=280;

export const deviceProfiles={
  'alcons-ccs8-280':{
    id:'alcons-ccs8-280',label:'Alcons CCS8 · XLS 280W',manufacturer:'Alcons Audio',model:'CCS8',
    sensitivityDb:ccs8SensitivityDb,inventoryPowerW:inventoryNominalPowerW,
    referenceSPL:ccs8SensitivityDb+10*Math.log10(inventoryNominalPowerW),
    currentManufacturerContinuousW:305,nominalPeakSPLWithSentinel3:122,beamwidthDeg:90,
    dimensionsMm:'489 × 282 × 237',weightKg:11,frequencyRange:'74 Hz–20 kHz (±3 dB)',
    specs:{'민감도':'96 dB (200 Hz–10 kHz)','정격':'305 W AES (현행 사양)','최대 음압':'122 dB peak (Sentinel3)','크기':'489 × 282 × 237 mm','무게':'약 11 kg','지향각':'90° conical'},
    source:'https://www.alconsaudio.com/product/ccs8/',
    note:'민감도 96 dB와 XLS 표기 280 W로 계산한 이상적 기준 SPL. 현행 제조사 사양은 305 W/AES 및 Sentinel3 구동 시 공칭 피크 122 dB이며, XLS 장비 개정판·현장 앰프는 미확인. 방사각 90°는 근사 지향성 모델에만 사용.'
  },
  'inv-nuq8':{id:'inv-nuq8',label:'Turbosound NUQ-8',manufacturer:'Turbosound',model:'NuQ-8',sensitivityDb:94,ratedPowerW:250,referenceSPL:94+10*Math.log10(250),beamwidthDeg:100,source:'https://www.fullcompass.com/common/files/6297-nuq8.pdf',specs:{'민감도':'94 dB (1 W/1 m)','정격':'250 W continuous / 500 W program','기준 SPL @ 1m':'약 118.0 dB (이론 환산)','최대 SPL':'118 dB continuous / 124 dB peak','크기':'464 × 272 × 220 mm','무게':'약 9.5 kg','지향각':'100° × 60°'},note:'제조사 NuQ-8 datasheet의 사양입니다. 장비표의 NUQ-8과 명칭은 일치하나 실제 revision 및 로비 설치 상태는 확인되지 않았습니다. 기준 SPL은 민감도와 연속 정격으로 환산한 수치입니다.'},
  'inv-nuq15':{id:'inv-nuq15',label:'Turbosound NUQ-15',manufacturer:'Turbosound',model:'NuQ-15',sensitivityDb:100,ratedPowerW:600,referenceSPL:100+10*Math.log10(600),beamwidthDeg:80,source:'https://warehousesound.com/r/turbosoundNUQ15.pdf',specs:{'민감도':'100 dB (1 W/1 m)','정격':'600 W continuous / 1,200 W program','기준 SPL @ 1m':'약 127.8 dB (이론 환산)','최대 SPL':'129 dB continuous / 135 dB peak','크기':'712 × 430 × 385 mm','무게':'26 kg','지향각':'80° × 50°'},note:'Turbosound NuQ-15 engineering datasheet의 사양입니다. XLS의 NUQ-15과 모델명은 일치합니다. 기준 SPL은 민감도와 연속 정격 기준 계산값이며, 앰프·DSP 및 현장 출력은 별도입니다.'},
  'inv-rt6c':{id:'inv-rt6c',label:'BG Radia RT-6C',manufacturer:'BG Radia',model:'RT-6C',sensitivityDb:88,ratedPowerW:80,referenceSPL:88+10*Math.log10(80),source:'https://www.aptech.ru/files/BG%20Radia/RT-6-series-literature.pdf',specs:{'민감도':'88 dB (2.83 V/1 m, 8 Ω)','정격':'80 W RMS','기준 SPL @ 1m':'약 107.0 dB (이론 환산)','크기':'약 224 mm 지름 × 114 mm 깊이','설치 깊이':'114 mm','무게':'약 1.8 kg','주파수':'50 Hz–25 kHz'},note:'BG Radia RT-Series 제조사 brochure 사양. XLS의 BGCORP RT-6C (Ribbon 80W)와 모델명이 대응하며 민감도·정격으로 기준값을 환산했습니다.'},
  'inv-tcsc50t':{id:'inv-tcsc50t',label:'Turbosound TCS-C50T',manufacturer:'Turbosound',model:'TCS-C50T',sensitivityDb:92,ratedPowerW:75,referenceSPL:110,beamwidthDeg:180,source:'https://cdn.mediavalet.com/aunsw/musictribe/GX-FjulQHEiFw_JAv-XNwQ/ZGFL8h3_Y0aJ8fv1RMEdjA/Original/8848197189662.pdf',specs:{'민감도':'92 dB (1 W/1 m, half-space)','정격':'75 W RMS / 150 W program','기준 SPL @ 1m':'110 dB continuous (제조사 표기)','최대 SPL':'110 dB continuous / 116 dB peak','크기':'268 mm 지름 × 83 mm 깊이','최소 설치 깊이':'206 mm','무게':'3.4 kg','지향각':'180° × 180°','변압기 탭':'100 V: 60/30/15 W · 70 V: 60/30/15/7.5 W'},note:'TCS-C50T 제조사 Quick Start Guide 사양. 실제 변압기 탭이 확인되지 않아 설치 상태에 따른 음압은 다를 수 있습니다.'}
  , 'inv-p9':{id:'inv-p9',model:'PWT P 9',specs:{'장비표 용도':'센터 스피커','장비표 수량':'12대','제조사/모델 자료':'검색 결과에서 정확한 제품 식별 불가'},note:'PWT P 9를 정확히 식별할 수 있는 신뢰 가능한 제조사 사양 자료를 찾지 못했습니다.'}
  , 'inv-p215':{id:'inv-p215',model:'P-215',specs:{'장비표 용도':'우퍼 스피커','장비표 수량':'2대','제조사/모델 자료':'정확한 제조사 식별 불가'},note:'P-215라는 이름은 여러 제조사의 제품에 쓰여, 장비표만으로 해당 제품을 특정하지 못했습니다.'}
  , 'inv-pff':{id:'inv-pff',model:'PFF',specs:{'장비표 용도':'언더발코니 4대 · 프런트필 6대','제조사/모델 자료':'정확한 제조사 식별 불가'},note:'PFF 약칭만으로 제조사와 제품을 특정할 수 없어 사양을 표시하지 않습니다.'}
  , 'inv-pl81':{id:'inv-pl81',model:'PL81',specs:{'장비표 용도':'사이드 필','장비표 수량':'4대','제조사/모델 자료':'정확한 제조사 식별 불가'},note:'PL81은 여러 제품에서 쓰이는 모델 표기입니다. 검색 결과 유사 제품은 있었지만 XLS 장비와 일치한다고 볼 근거가 없어 사양을 적용하지 않았습니다.'}
};

export function speakerReferenceSPL(speaker){
  return speaker.spl!==null&&speaker.spl!==''&&Number.isFinite(Number(speaker.spl))?Number(speaker.spl):null;
}

export function speakerBeamwidth(speaker){return Number(speaker.beamwidthDeg)||100;}

export function describeSpeakerProfile(speaker){return deviceProfiles[speaker.modelId]||null;}
