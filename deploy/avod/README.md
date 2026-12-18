# AmaarAmi free + ads, paid bina ads

Is package ke baad films sabke liye khuli hain. Guest aur free account ko ads dikhte hain, paid account aur
kids profile ko nahi. Isme ye sab hai: free films, Live TV,
AdSense code, sahi `ads.txt`, security fixes aur naya admin panel.

**`deploy_vps.sh` ya `git pull` mat chalana.** GitHub ka code live site se purana hai.

Database mein koi change nahi hota. Server ke tickets aur settings (`server/data/`) nahi badalte,
sirf purane demo help articles ki jagah naye aa jaate hain.

## Lagana

1. `deploy/avod` folder server par copy karo. Apne computer par, project folder se:

   ```powershell
   scp -r deploy/avod USER@SERVER:~/avod
   ```

2. Server par login karke ek command chalao:

   ```bash
   bash ~/avod/apply.sh
   ```

   Ye pehle poora backup leta hai, phir files lagata hai, build karta hai, nayi private login key
   banata hai aur site restart karta hai. Build fail ho to purani files khud wapas aa jaati hain.

3. Ant mein `DONE` aana chahiye. Sabko ek baar dobara sign in karna padega. Ye zaroori hai: purani
   login key GitHub par public thi.

## Check karna

- https://amaarami.com/ads.txt mein `pub-6055906451824124` dikhe
- Bina login ke ek film aur https://amaarami.com/live par ek channel chale
- https://amaarami.com/admin khule

## Kisi ko bina ads ka access dena

Admin panel > Ad-free access > "Give ad-free access". Yahin se din badha ya band kar sakte ho.

## Online payment (Razorpay + Stripe)

Plans page par Free plan (ads ke saath) aur 3 paid plans dikhte hain. Paid plan ek baar ka payment hai: 1 mahina (30 din) ya 1 saal (365 din) bina ads. Apne aap renew nahi hota.

Jab tak keys nahi daalte, "Go ad-free" button band rehta hai aur page par likha aata hai "Online payment is opening soon". Site baaki sab theek chalti hai.

Keys sirf server par `~/amaarami/server/.env` (ya jahan API ki .env hai) mein khud daalna, chat mein kabhi nahi:

```
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...      # Razorpay webhook banate waqt jo secret rakha
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
SITE_URL=https://amaarami.com
```

Phir `pm2 restart amaarami-api --update-env`.

- Rupee (INR) wale payment Razorpay se, baaki currency Stripe se. Ek hi ho to sab usi se.
- Razorpay dashboard: Payment capture "Automatic" rakhna. Webhook URL `https://amaarami.com/api/v1/payments/razorpay/webhook`, events `payment.captured` aur `order.paid`.
- Stripe dashboard: Webhook URL `https://amaarami.com/api/v1/payments/stripe/webhook`, event `checkout.session.completed`.
- Pehle test keys (`rzp_test_`, `sk_test_`) se ek payment karke dekhna, phir live keys.

## Wapas purana version

```bash
bash ~/avod/undo.sh
```

## Optional

Support ke naye messages email par bhi chahiye to `server/.env` mein `SUPPORT_INBOX=aapka@email` likho
aur `pm2 restart amaarami-api` chalao. Messages admin panel mein waise bhi dikhte hain.

## AdSense mein, deploy ke baad

1. Sites mein amaarami.com par ads.txt ka status "Authorized" hone do, phir **Request review** dabao.
2. Privacy & messaging mein Google ka consent message chalu karo (Europe aur UK ke visitors ke liye zaroori).
3. Auto ads ke page exclusions mein `/login`, `/signup`, `/account`, `/profiles` aur `/watch` jodo.
   Admin panel aur kids profile par site khud ad code load nahi karti.
