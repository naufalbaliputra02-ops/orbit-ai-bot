const { chromium } = require("playwright");
const fs = require("fs");
const crypto = require("crypto");
const { privateKeyToAccount } = require("viem/accounts");

// ===== CONFIG =====
const MAIN_REF = "5V65WHXR"; // ref code utama Val
const MAIN_ADDR = "0x3443ccea8A2DcE5FdD8AD678210c4F4FCD2580b1";
const NUM_REFS = process.argv[2] ? parseInt(process.argv[2]) : 3;
const DELAY_BETWEEN = 15000; // 15 detik antar akun
const WALLETS_FILE = "/tmp/orbit-bot/wallets.json";

// ===== HELPERS =====
function hexToStr(h){if(h.startsWith("0x"))h=h.slice(2);let s="";for(let i=0;i<h.length;i+=2)s+=String.fromCharCode(parseInt(h.substring(i,i+2),16));return s;}

function generateWallet() {
  const pk = "0x" + crypto.randomBytes(32).toString("hex");
  const account = privateKeyToAccount(pk);
  return { address: account.address, privateKey: pk };
}

// Load existing wallets or create new
function loadWallets() {
  if (fs.existsSync(WALLETS_FILE)) {
    try { return JSON.parse(fs.readFileSync(WALLETS_FILE)); } catch {}
  }
  return [];
}

async function runWallet(refWallet, refCode, idx, total) {
  const { address, privateKey } = refWallet;
  const account = privateKeyToAccount(privateKey);
  
  console.log(`\n[${idx+1}/${total}] Wallet: ${address.substring(0,10)}...`);
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  
  context.on("page", () => {}); // silent popups
  
  // Inject MetaMask + override window.open to capture ref
  await context.addInitScript((addr) => {
    // Block popups from opening but intercept URL
    window.__pm = [];
    window.__popupUrls = [];
    window.open = function(url) {
      if (url) window.__popupUrls.push(url);
      return { close: () => {}, focus: () => {}, closed: true };
    };
    
    window.ethereum = {
      isMetaMask: true, chainId: "0x38", selectedAddress: addr,
      request: async (r) => {
        if (["eth_requestAccounts","eth_accounts"].includes(r.method)) return [addr];
        if (r.method === "eth_chainId") return "0x38";
        if (r.method === "personal_sign") {
          window.__pm.push(r.params[0]);
          for (let i = 0; i < 300 && !window.__signed; i++) await new Promise(r => setTimeout(r, 100));
          const s = window.__signed; window.__signed = null; return s || "0x" + "00".repeat(65);
        }
        return null;
      },
      on: () => {}, off: () => {}, removeListener: () => {}, addListener: () => {},
      enable: async () => [addr], send: async () => {}, isConnected: () => true,
    };
    setInterval(() => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", {
      detail: { info: { uuid: "mm", name: "MetaMask", rdns: "io.metamask" }, provider: window.ethereum }
    })), 100);
  }, address);

  const page = await context.newPage();
  
  // Sign poller
  const signInterval = setInterval(async () => {
    try {
      const msgs = await page.evaluate(() => { const m = window.__pm || []; window.__pm = []; return m; });
      for (const msg of msgs) {
        const d = msg.startsWith("0x") ? hexToStr(msg) : msg;
        await page.evaluate(s => { window.__signed = s; }, await account.signMessage({ message: d }));
      }
    } catch (e) {}
  }, 500);

  try {
    // ===== AUTH =====
    await page.goto(`https://www.orbitai.global/ref?code=${refCode}`, { 
      waitUntil: "domcontentloaded", timeout: 25000 
    });
    await page.waitForTimeout(5000);
    
    await page.locator('button:has-text("Login")').first().click({ timeout: 5000 });
    await page.waitForTimeout(4000);
    
    await page.locator('button:has-text("Continue with a wallet")').first().click({ timeout: 5000 });
    await page.waitForTimeout(4000);
    
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("button,div,span,p,li")) {
        if (el.textContent?.trim() === "MetaMask" && el.offsetParent) { el.click(); return; }
      }
    });
    await page.waitForTimeout(12000);
    
    const authed = await page.evaluate(() => 
      JSON.parse(localStorage.getItem("auth-store") || "{}")?.state?.isAuthenticated
    );
    
    if (!authed) {
      console.log(`  ❌ Auth failed`);
      clearInterval(signInterval);
      await browser.close();
      return { success: false, address, error: "auth" };
    }
    
    // ===== FLEET + TASKS =====
    await page.goto("https://www.orbitai.global/fleet", { 
      waitUntil: "domcontentloaded", timeout: 20000 
    });
    await page.waitForTimeout(5000);
    
    // Click Claim (Unclaimed YieldPTS)
    let claimedPts = false;
    try {
      const btns = await page.$$("button, a, span, div, [role='button']");
      for (const btn of btns) {
        try {
          const t = (await btn.textContent()) || "";
          if (/unclaimed|claim/i.test(t) && await btn.isVisible()) {
            await btn.click();
            claimedPts = true;
            break;
          }
        } catch {}
      }
    } catch {}
    
    // ===== CLICK TASK: FOLLOW ON X =====
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("div, section, article")) {
        const t = d.textContent || "";
        if (t.includes("Follow on X") && t.includes("PTS")) {
          for (const l of d.querySelectorAll("a")) {
            if ((l.textContent || "").trim().toLowerCase() === "start") { l.click(); return; }
          }
        }
      }
    });
    await page.waitForTimeout(3000);
    
    // Claim
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("button, a, span, div, [role='button']")) {
        const t = (el.textContent || "").trim().toLowerCase();
        if ((t === "unclaimed yieldpts" || t.includes("yieldpts")) && el.offsetParent) {
          el.click(); return;
        }
      }
    });
    await page.waitForTimeout(2000);
    
    // ===== CLICK TASK: JOIN TELEGRAM =====
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("div, section, article")) {
        const t = d.textContent || "";
        if ((t.includes("Join Telegram") || t.includes("Telegram Group")) && t.includes("PTS")) {
          for (const l of d.querySelectorAll("a")) {
            if ((l.textContent || "").trim().toLowerCase() === "start") { l.click(); return; }
          }
        }
      }
    });
    await page.waitForTimeout(3000);
    
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("button, a, span, div, [role='button']")) {
        const t = (el.textContent || "").trim().toLowerCase();
        if ((t === "unclaimed yieldpts" || t.includes("yieldpts")) && el.offsetParent) {
          el.click(); return;
        }
      }
    });
    await page.waitForTimeout(2000);
    
    // ===== CLAIM TOTAL (Unclaimed YieldPTS button) =====
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("button, a, span, div, [role='button']")) {
        const t = (el.textContent || "").trim().toLowerCase();
        if (t.includes("yieldpts") && el.offsetParent) { el.click(); return; }
      }
    });
    await page.waitForTimeout(3000);
    
    // ===== CHECK RESULT =====
    await page.goto("https://www.orbitai.global/fleet", { 
      waitUntil: "domcontentloaded", timeout: 15000 
    });
    await page.waitForTimeout(4000);
    
    const body = await page.evaluate(() => document.body.innerText);
    const pts = body.match(/Total Accumulated[^\d]*([\d.,]+)/i);
    const tasksDone = body.includes("COMPLETED");
    
    console.log(`  ✅ ${pts?.[1] || "?"} PTS | Tasks: ${tasksDone ? "COMPLETED" : "partial"}`);
    
    clearInterval(signInterval);
    await browser.close();
    
    return { success: true, address, points: pts?.[1] || "?", tasksCompleted: tasksDone };
    
  } catch (e) {
    console.log(`  ❌ Error: ${e.message.substring(0, 60)}`);
    clearInterval(signInterval);
    try { await browser.close(); } catch {}
    return { success: false, address, error: e.message.substring(0, 60) };
  }
}

// ===== MAIN =====
async function main() {
  console.log("=== Orbit AI Auto-Referral Bot ===\n");
  console.log(`Main wallet: ${MAIN_ADDR}`);
  console.log(`Ref code: ${MAIN_REF}`);
  console.log(`Target: ${NUM_REFS} referrals\n`);
  
  let wallets = loadWallets();
  const existingCount = wallets.length;
  
  // Generate new wallets if needed
  while (wallets.length < NUM_REFS) {
    wallets.push(generateWallet());
  }
  
  // Save updated wallet list
  fs.writeFileSync(WALLETS_FILE, JSON.stringify(wallets, null, 2));
  console.log(`Wallets: ${wallets.length} total (${existingCount} existing, ${wallets.length - existingCount} new)`);
  
  // Process each wallet
  const results = [];
  for (let i = 0; i < NUM_REFS; i++) {
    const result = await runWallet(wallets[i], MAIN_REF, i, NUM_REFS);
    results.push({ ...result, wallet: wallets[i] });
    
    if (i < NUM_REFS - 1) {
      console.log(`\n⏳ Waiting ${DELAY_BETWEEN/1000}s before next wallet...`);
      await new Promise(r => setTimeout(r, DELAY_BETWEEN));
    }
  }
  
  // ===== SUMMARY =====
  console.log("\n========================================");
  console.log("              FINAL REPORT               ");
  console.log("========================================");
  
  const success = results.filter(r => r.success);
  console.log(`Successful: ${success.length}/${NUM_REFS}`);
  
  if (success.length > 0) {
    console.log(`Estimated main wallet bonus: +${success.length * 50000} PTS from invites`);
  }
  
  console.log("\nWallet details:");
  results.forEach((r, i) => {
    const icon = r.success ? "✅" : "❌";
    console.log(`  ${icon} #${i+1}: ${r.wallet.address} — ${r.points || r.error || "?"}`);
  });
  
  // Save final results
  fs.writeFileSync("/tmp/orbit-bot/ref-results.json", JSON.stringify({
    timestamp: new Date().toISOString(),
    mainWallet: MAIN_ADDR,
    refCode: MAIN_REF,
    totalRefs: NUM_REFS,
    successful: success.length,
    estimatedBonus: success.length * 50000,
    results: results.map(r => ({
      address: r.wallet.address,
      success: r.success,
      points: r.points || null,
      error: r.error || null,
    })),
  }, null, 2));
  
  console.log("\n💾 Wallet keys saved: /tmp/orbit-bot/wallets.json");
  console.log("📊 Report saved: /tmp/orbit-bot/ref-results.json");
  console.log("✅ Done!");
}

main().catch(e => { console.error("FATAL:", e.message); process.exit(1); });
