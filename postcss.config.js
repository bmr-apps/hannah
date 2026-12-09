export default {
  // 메인 화면만 Tailwind 를 쓴다(원래 CDN 으로 쓰던 것을 함께 빌드). 동적으로 만드는 클래스도 잡히도록 생성된 코드 전체를 살핀다.
  plugins: { tailwindcss: { content: ['./index.html', './src/generated/index-*.js', './src/runtime/*.js'] } }
};
