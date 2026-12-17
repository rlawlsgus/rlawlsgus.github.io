// =====================================================================
//  홈페이지 내용 파일
//  글, 논문, 소식, 이력, 링크, 놀이기구 목록을 모두 여기서 고쳐요.
//  코드를 몰라도 따옴표 안의 글자만 바꾸면 돼요.
//  - 주소(url)가 빈칸("")이면 화면에 "주소 없음"으로 표시돼요.
//  - 항목을 추가할 땐 { ... } 덩어리를 복사해서 쉼표(,)로 이어 붙이세요.
//  - 영어 버전: 항목마다 en: { ... } 안에 같은 이름의 칸을 영어로 적어요.
//    영어 칸이 비어 있으면 그 자리에는 한국어가 그대로 나와요.
// =====================================================================

export default {
  // true 이면 "아직 예시 내용이 남아 있어요" 안내가 보여요. 다 채우면 false 로 바꾸세요.
  placeholder: false,

  profile: {
    name: '김진현',
    nameEn: 'Jinhyun Kim',
    role: '고려대학교 컴퓨터학과 · IIIXR Lab 학부연구생',
    // 한 줄 소개 (선택). 적으면 이름 아래에 크게 나와요. 비워 두면 안 보여요.
    tagline: '',
    interests: ['군중 시뮬레이션', 'Vision-Language-Action 에이전트', '월드 모델', '사람다운 내비게이션', 'XR'],
    en: {
      role: 'Undergraduate Researcher, IIIXR Lab · Department of Computer Science and Engineering, Korea University',
      interests: ['Crowd simulation', 'Vision-Language-Action agents', 'World models', 'Human-like navigation', 'XR']
    },
    email: 'rlawlsgus0623@korea.ac.kr',
    // 프로필 사진. assets 폴더에 photo.jpg 라는 이름으로 넣으면 이름 옆에 나와요.
    // 다른 이름이나 형식(png 등)이면 아래 주소를 바꾸세요. 파일이 없으면 사진 자리는 안 보여요.
    photo: 'assets/photo.jpg'
  },

  // 바깥 링크. 순서대로 보여요.
  links: [
    { label: 'GitHub', url: 'https://github.com/rlawlsgus' },
    { label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=FC8y9HQAAAAJ' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/진현-김-3301893b3' },
    { label: 'IIIXR Lab', url: 'https://iiixr.korea.ac.kr/' }
    // { label: 'CV (PDF)', url: '' }   // CV 파일 주소가 생기면 앞의 // 를 지우세요
  ],

  github: {
    username: 'rlawlsgus',
    // true 면 GitHub Pages 에서 최근 저장소를 자동으로 불러와 보여줘요.
    showRecentRepos: true,
    // 꼭 보여주고 싶은 저장소 (선택). 비워 두어도 돼요.
    highlights: [
      // { name: '저장소 이름', desc: '한 줄 설명', url: 'https://github.com/rlawlsgus/저장소' }
    ]
  },

  // 논문. 위에 있을수록 먼저 보여요. me 에 적은 이름은 저자 목록에서 굵게 표시돼요.
  me: 'Jinhyun Kim',
  papers: [
    {
      title: 'Seeing Beyond the Next Step: World-Model-Guided Human-Like Navigation in Multi-Agent Scenes',
      authors: 'Seong-Eun Hong, JuYeong Hwang, Jinhyun Kim, Hanyoung Jang, HyeongYeop Kang',
      venue: 'arXiv 2611.07730',
      year: 2026,
      tags: ['내비게이션', '월드 모델'],
      en: { tags: ['Navigation', 'World models'] },
      links: { paper: 'https://arxiv.org/abs/2611.07730', project: '', code: '' }
    },
    {
      title: 'CrowdVLA: Embodied Vision-Language-Action Agents for Context-Aware Crowd Simulation',
      authors: 'Juyeong Hwang*, Seong-Eun Hong*, Jinhyun Kim, JaeYoung Seon, Giljoo Nam, Hanyoung Jang, HyeongYeop Kang',
      venue: 'arXiv 2604.05525',
      year: 2026,
      tags: ['군중 시뮬레이션', 'VLA'],
      en: { tags: ['Crowd simulation', 'VLA'] },
      links: { paper: 'https://arxiv.org/pdf/2604.05525', project: '', code: '' }
    }
  ],

  // 소식. 날짜는 'YYYY-MM' 또는 'YYYY-MM-DD'. 위에 있을수록 먼저 보여요.
  news: [
    { date: '2026-11', text: 'Seeing Beyond the Next Step 논문을 arXiv에 공개', url: 'https://arxiv.org/abs/2611.07730', en: { text: 'Posted “Seeing Beyond the Next Step” on arXiv.' } },
    { date: '2026-10', text: 'NC AI EmbodiedAI 팀에서 인턴 시작', url: '', en: { text: 'Started an internship with the EmbodiedAI team at NC AI.' } },
    { date: '2026-04', text: 'CrowdVLA 논문을 arXiv에 공개', url: 'https://arxiv.org/pdf/2604.05525', en: { text: 'Posted “CrowdVLA” on arXiv.' } },
    { date: '2025-07', text: 'IIIXR Lab 학부연구생으로 연구 시작', url: 'https://iiixr.korea.ac.kr/', en: { text: 'Joined IIIXR Lab as an undergraduate researcher.' } }
  ],

  // 이력. 묶음(group)마다 항목을 나눠 적어요.
  cv: [
    {
      group: '경력', en: { group: 'Experience' },
      items: [
        { period: '2026.10 – 현재', title: '인턴', place: 'NC AI · EmbodiedAI 팀', en: { period: 'Oct 2026 – present', title: 'Intern', place: 'NC AI · EmbodiedAI Team' } },
        { period: '2025.07 – 현재', title: '학부연구생', place: 'IIIXR Lab, 고려대학교', en: { period: 'Jul 2025 – present', title: 'Undergraduate Researcher', place: 'IIIXR Lab, Korea University' } }
      ]
    },
    {
      group: '학력', en: { group: 'Education' },
      items: [
        { period: '2024.03 – 현재', title: '컴퓨터학과 학사과정', place: '고려대학교', en: { period: 'Mar 2024 – present', title: 'B.S. student, Computer Science and Engineering', place: 'Korea University' } }
      ]
    }
  ],

  // 세계 안의 건축물. 각 건물이 홈페이지 내용 하나를 맡아요.
  // id: 내용 묶음 이름 (about, papers, news, cv, github)
  // title: 탭과 건물 이름표에 나오는 이름
  // model(선택): house 집, library 도서관, kiosk 신문 가판대, signpost 이정표, workshop 작업실
  // at(선택): [x, z] 자리 (가운데 풀밭 반지름은 약 36m), face(선택): 바라보는 각도(라디안)
  sections: [
    { id: 'about', title: '소개', en: { title: 'About' } },
    { id: 'papers', title: '논문', en: { title: 'Publications' } },
    { id: 'news', title: '소식', en: { title: 'News' } },
    { id: 'cv', title: '이력', en: { title: 'CV' } },
    { id: 'github', title: 'GitHub' }
  ],

  // 세계에 들어가는 놀이 요소. toys 폴더의 파일 이름(확장자 빼고)을 한 줄씩 적어요.
  // 새 요소를 만들었다면 여기에 이름 한 줄만 더하면 세계에 나타나요.
  toys: ['balls', 'xylophone', 'pond', 'fireworks', 'brush', 'ecosystem', 'people', 'possess']
};
