// PageShell — the structural wrapper that every generated page mounts.
// Reads topMenu items from props so each flow can have its own menu.
//
// The render prop receives a ctx object with simple stub state. Real
// prototypes typically pass routing functions, currently-active record,
// etc. — override the ctx shape here once when you adapt this skeleton.

function TopMenu({ items = [], active = null, brand = "Better UI" }) {
  return (
    <header className="bu-top-menu">
      <div className="bu-wordmark">{brand}</div>
      <nav>
        {items.map((label) => (
          <a key={label} href="#" className={label === active ? "active" : ""}>
            {label}
          </a>
        ))}
      </nav>
      <div className="bu-account">account</div>
    </header>
  );
}

function PageShell({ flow, step, topMenu = [], brand, render }) {
  const [active, setActive] = React.useState(topMenu[0] || null);
  const [drop, setActiveDrop] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [winnerSeat, setWinnerSeat] = React.useState(null);

  const ctx = {
    flow,
    step,
    active,
    setActive,
    go: (target) => {
      if (typeof target === "string" && topMenu.includes(target)) setActive(target);
    },
    drop,
    setActiveDrop,
    selected,
    setSelected,
    winnerSeat,
    setWinnerSeat,
  };

  return (
    <div className="bu-page">
      <TopMenu items={topMenu} active={active} brand={brand || flow} />
      <main>{render ? render(ctx) : null}</main>
      <a className="demo-banner" href="../index.html">↩ navigator</a>
    </div>
  );
}

Object.assign(window, { TopMenu, PageShell });
