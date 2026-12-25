export function RawElements() {
  return (
    <>
      <div /> {/* expect: noRestrictedElements */}
      <span>text</span> {/* expect: noRestrictedElements */}
      <p>text</p> {/* expect: noRestrictedElements */}
      <h1>text</h1> {/* expect: noRestrictedElements */}
      <h2>text</h2> {/* expect: noRestrictedElements */}
      <h3>text</h3> {/* expect: noRestrictedElements */}
      <h4>text</h4> {/* expect: noRestrictedElements */}
      <h5>text</h5> {/* expect: noRestrictedElements */}
      <h6>text</h6> {/* expect: noRestrictedElements */}
      <a href="/orders">text</a> {/* expect: noRestrictedElements */}
      <button type="button">text</button> {/* expect: noRestrictedElements */}
      <input /> {/* expect: noRestrictedElements */}
      <select /> {/* expect: noRestrictedElements */}
      <textarea /> {/* expect: noRestrictedElements */}
      <table /> {/* expect: noRestrictedElements */}
      <section>text</section> {/* expect: noRestrictedElements */}
      <nav /> {/* expect: noRestrictedElements */}
      <aside /> {/* expect: noRestrictedElements */}
      <header /> {/* expect: noRestrictedElements */}
      <main /> {/* expect: noRestrictedElements */}
      <details /> {/* expect: noRestrictedElements */}
      <summary>text</summary> {/* expect: noRestrictedElements */}
      <tr /> {/* expect: noRestrictedElements */}
      <td /> {/* expect: noRestrictedElements */}
      <th /> {/* expect: noRestrictedElements */}
      <ul /> {/* expect: noRestrictedElements */}
      <ol /> {/* expect: noRestrictedElements */}
      <li>text</li> {/* expect: noRestrictedElements */}
      <hr /> {/* expect: noRestrictedElements */}
      <dialog /> {/* expect: noRestrictedElements */}
      <label htmlFor="name">text</label> {/* expect: noRestrictedElements */}
      <progress /> {/* expect: noRestrictedElements */}
      <svg aria-hidden="true" /> {/* expect: noRestrictedElements */}
      <img src="/gear.png" alt="Gear" /> {/* expect: noImgElement */}
    </>
  );
}
