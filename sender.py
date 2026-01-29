import requests
import json
import sys

# رابط raw المباشر لملف APK في مستودع GitHub
apk_url = "https://raw.githubusercontent.com/monty466213/sender/main/app-debug.apk"

# إعدادات ال API
url = "https://api.ultramsg.com/instance140608/messages/document"
payload = {
    "token": "w294ofn0omxh7ry3",        # رمز المصادقة - تأكد من صحته
    "to": "+201040811862",             # رقم واتساب المستلم
    "document": apk_url,               # الرابط المباشر للـ APK (raw)
    "filename": "Test.png",       # اسم الملف المراد ظهوره للمستلم
    # نوع الملف الصحيح لـ APK
    "content_type": "application/vnd.android.package-archive",
    "body": "الملف المطلوب",            # نص الرسالة المصاحبة
    "priority": "10"
}

headers = {'Content-Type': 'application/json'}

def check_url_ok(url_to_check, timeout=10):
    try:
        r = requests.head(url_to_check, allow_redirects=True, timeout=timeout)
        return r.status_code == 200
    except Exception as e:
        print("فشل التحقق من الرابط:", e)
        return False

# تحقق أن رابط الـ APK متاح قبل الإرسال
if not check_url_ok(apk_url):
    print("رابط الـ APK غير متاح أو لا يُرجع حالة 200. تأكد من أن الملف موجود على GitHub وأن الرابط 'raw' صحيح.")
    sys.exit(1)

# أرسل الطلب
try:
    response = requests.post(url, json=payload, headers=headers, timeout=30)
    # حاول طباعة JSON إذا أمكن، أو النص الخام
    try:
        print("Response:", response.json())
    except ValueError:
        print("Response text:", response.text)
    print("HTTP status code:", response.status_code)
except requests.RequestException as e:
    print("حدث خطأ أثناء إرسال الطلب:", e)
