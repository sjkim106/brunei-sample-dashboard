'use client';
export default function ErrorPage({ reset }) { return <main className="p-8" role="alert"><h1>화면을 불러오지 못했습니다.</h1><button className="btn" onClick={reset}>다시 시도</button></main>; }
