export function RawElements() {
  return (
    <>
      <div /> {/* expect: noRestrictedElements */}
      <span>1</span> {/* expect: noRestrictedElements */}
      <p>1</p> {/* expect: noRestrictedElements */}
      <h1>1</h1> {/* expect: noRestrictedElements */}
      <h2>1</h2> {/* expect: noRestrictedElements */}
      <h3>1</h3> {/* expect: noRestrictedElements */}
      <h4>1</h4> {/* expect: noRestrictedElements */}
      <h5>1</h5> {/* expect: noRestrictedElements */}
      <h6>1</h6> {/* expect: noRestrictedElements */}
      <a href="/orders">1</a> {/* expect: noRestrictedElements */}
      <button type="button">1</button> {/* expect: noRestrictedElements */}
      <input /> {/* expect: noRestrictedElements */}
      <select /> {/* expect: noRestrictedElements */}
      <textarea /> {/* expect: noRestrictedElements */}
      <table /> {/* expect: noRestrictedElements */}
      <section>1</section> {/* expect: noRestrictedElements */}
      <nav /> {/* expect: noRestrictedElements */}
      <aside /> {/* expect: noRestrictedElements */}
      <header /> {/* expect: noRestrictedElements */}
      <main /> {/* expect: noRestrictedElements */}
      <details /> {/* expect: noRestrictedElements */}
      <summary>1</summary> {/* expect: noRestrictedElements */}
      <tr /> {/* expect: noRestrictedElements */}
      <td /> {/* expect: noRestrictedElements */}
      <th /> {/* expect: noRestrictedElements */}
      <ul /> {/* expect: noRestrictedElements */}
      <ol /> {/* expect: noRestrictedElements */}
      <li>1</li> {/* expect: noRestrictedElements */}
      <hr /> {/* expect: noRestrictedElements */}
      <dialog /> {/* expect: noRestrictedElements */}
      <label htmlFor="name">1</label> {/* expect: noRestrictedElements */}
      <progress /> {/* expect: noRestrictedElements */}
      <footer /> {/* expect: noRestrictedElements */}
      <code>1</code> {/* expect: noRestrictedElements */}
      <pre>1</pre> {/* expect: noRestrictedElements */}
      <kbd>1</kbd> {/* expect: noRestrictedElements */}
      <blockquote>1</blockquote> {/* expect: noRestrictedElements */}
      <time>10:00</time> {/* expect: noRestrictedElements */}
      <dl /> {/* expect: noRestrictedElements */}
      <dt>1</dt> {/* expect: noRestrictedElements */}
      <dd>1</dd> {/* expect: noRestrictedElements */}
      <thead /> {/* expect: noRestrictedElements */}
      <tbody /> {/* expect: noRestrictedElements */}
      <tfoot /> {/* expect: noRestrictedElements */}
      <caption>1</caption> {/* expect: noRestrictedElements */}
      <colgroup /> {/* expect: noRestrictedElements */}
      <col /> {/* expect: noRestrictedElements */}
      <option>1</option> {/* expect: noRestrictedElements */}
      <optgroup label="1" /> {/* expect: noRestrictedElements */}
      <datalist /> {/* expect: noRestrictedElements */}
      <menu /> {/* expect: noRestrictedElements */}
      <meter /> {/* expect: noRestrictedElements */}
      <strong>1</strong> {/* expect: noRestrictedElements */}
      <b>1</b> {/* expect: noRestrictedElements */}
      <small>1</small> {/* expect: noRestrictedElements */}
      <s>1</s> {/* expect: noRestrictedElements */}
      <style>{1}</style> {/* expect: noRestrictedElements */}
      <link rel="stylesheet" href="/extra.css" /> {/* expect: noRestrictedElements */}
      <svg aria-hidden="true" /> {/* expect: noRestrictedElements */}
      <img src="/gear.png" alt="" /> {/* expect: noImgElement */}
      {/* Allowed: Astryx has no component for these (doc 05). */}
      <form>
        <fieldset>
          <legend>1</legend>
        </fieldset>
      </form>
      <figure>
        <figcaption>
          <em>1</em>
        </figcaption>
      </figure>
    </>
  );
}
