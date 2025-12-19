from flask import Flask, request, abort
from linebot import LineBotApi, WebhookHandler
from linebot.exceptions import InvalidSignatureError
from linebot.models import MessageEvent, TextMessage, ImageMessage, TextSendMessage
import os, re

import db
from expense_agent import chat, guess_from_image  # ✅ 多 import guess_from_image

app = Flask(__name__)

line_bot_api = LineBotApi(os.getenv("CHANNEL_ACCESS_TOKEN"))
handler = WebhookHandler(os.getenv("CHANNEL_SECRET"))

db.init_db()

@app.route("/callback", methods=["POST"])
def callback():
    signature = request.headers["X-Line-Signature"]
    body = request.get_data(as_text=True)
    try:
        handler.handle(body, signature)
    except InvalidSignatureError:
        abort(400)
    return "OK"

# ✅ 圖片訊息：辨識 -> 有金額直接記帳；沒金額就存 pending 並追問
@handler.add(MessageEvent, message=ImageMessage)
def handle_image(event: MessageEvent):
    user_id = event.source.user_id
    message_id = event.message.id

    try:
        content = line_bot_api.get_message_content(message_id)
        image_bytes = b"".join(content.iter_content())
        mime = getattr(content, "headers", {}).get("Content-Type", "image/jpeg")

        guess = guess_from_image(image_bytes, mime=mime)

        # 收據且抓到總額：直接記帳
        if guess.kind == "receipt" and guess.amount is not None:
            db.add_expense(
                user_id=user_id,
                amount=float(guess.amount),
                category=guess.category,
                note=guess.note or guess.item_name,
                ts=None
            )
            reply_text = f"✅ 已記帳：{guess.amount} 元（{guess.category or '未分類'}）\n備註：{guess.note or guess.item_name}"
        else:
            # 物品照/抓不到金額：先存 pending，等使用者回金額
            db.set_pending_expense(
                user_id=user_id,
                category=guess.category,
                note=(guess.note or guess.item_name),
                ts=None
            )
            reply_text = (
                f"我看起來是：{guess.item_name}\n"
                f"建議分類：{guess.category or '未分類'}\n"
                "請回覆金額（例如：35），我就幫你記帳。"
            )

    except Exception as e:
        print("image error:", e)
        reply_text = "圖片辨識目前有點問題，晚點再試試看 QQ"

    line_bot_api.reply_message(event.reply_token, TextSendMessage(text=reply_text))

# ✅ 文字訊息：若有 pending 且你回的是金額，就補上完成記帳；否則走原本 chat
@handler.add(MessageEvent, message=TextMessage)
def handle_message(event: MessageEvent):
    user_id = event.source.user_id
    user_text = event.message.text.strip()

    try:
        # 取消 pending
        if user_text.lower() in ["取消", "cancel"]:
            db.clear_pending_expense(user_id)
            reply_text = "已取消上一張照片的待記帳項目。"
        else:
            pending = db.get_pending_expense(user_id)
            if pending:
                m = re.search(r"(\d+(?:\.\d+)?)", user_text)
                if m:
                    amount = float(m.group(1))
                    db.add_expense(
                        user_id=user_id,
                        amount=amount,
                        category=pending.get("category"),
                        note=pending.get("note"),
                        ts=None
                    )
                    db.clear_pending_expense(user_id)
                    reply_text = f"✅ 已記帳：{amount} 元（{pending.get('category') or '未分類'}）\n備註：{pending.get('note') or ''}"
                else:
                    reply_text = "我已辨識上一張照片，請直接回覆金額（例如：35）。"
            else:
                reply_text = chat(user_text, user_id=user_id)

    except Exception as e:
        print("chat error:", e)
        reply_text = "記帳系統目前有點問題，晚點再試試看 QQ"

    line_bot_api.reply_message(event.reply_token, TextSendMessage(text=reply_text))

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=2486)
