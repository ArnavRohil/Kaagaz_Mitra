import { useSyncExternalStore } from "react";

export type Language = "en" | "hi";

// English keys are also the fallback. Only interface text belongs here: never
// document values or API explanations. No translation service is used for labels.
export const hindi = {
  "What we found, why it matters, and what you can do next.": "क्या मिला, उसका क्या महत्व है और अब आप क्या कर सकते हैं।",
  "What do you need help with?": "आपको किस काम में मदद चाहिए?",
  "Pick the service you are applying for. We'll check your documents against its rules.": "जिस सेवा के लिए आवेदन करना है, उसे चुनें। हम उसके नियमों के अनुसार आपके दस्तावेज़ जाँचेंगे।",
  "Passport reissue": "पासपोर्ट दोबारा जारी कराना",
  "Bank KYC": "बैंक KYC",
  "Scholarship": "छात्रवृत्ति",
  "PM-KISAN (farmers)": "पीएम-किसान (किसानों के लिए)",
  "Business registration (Udyam)": "व्यवसाय पंजीकरण (उद्यम)",
  "Old Age Pension": "वृद्धावस्था पेंशन",
  "Fix a name, spelling or detail before reissuing your passport.": "पासपोर्ट दोबारा बनवाने से पहले नाम, वर्तनी या अन्य विवरण जाँचें।",
  "Update or re-verify your bank account KYC details.": "अपने बैंक खाते के KYC विवरण अपडेट करें या फिर जाँचें।",
  "Apply for a scholarship and check your documents match.": "छात्रवृत्ति के लिए आवेदन करें और दस्तावेज़ों के विवरण मिलाएँ।",
  "Farmer income support — keep your records consistent.": "किसान आय सहायता — अपने रिकॉर्ड के विवरण मिलाएँ।",
  "Register or update your Udyam / MSME business details.": "उद्यम / MSME व्यवसाय का पंजीकरण करें या विवरण अपडेट करें।",
  "Available service from our verified rulebook.": "हमारी जाँची गई नियम-पुस्तिका में उपलब्ध सेवा।",
  "Available services": "उपलब्ध सेवाएँ", "Selected": "चुना गया", "Coming soon": "जल्द उपलब्ध होगा",
  "Back": "पीछे", "Go back": "वापस जाएँ", "Continue": "आगे बढ़ें", "Start over": "फिर से शुरू करें",
  "Back to review": "विवरण जाँचने के लिए वापस जाएँ", "Nothing to show here yet.": "अभी यहाँ दिखाने के लिए कुछ नहीं है।",
  "Demo": "डेमो", "Demo personas": "डेमो के काल्पनिक लोग", "Try a sample person:": "एक काल्पनिक उदाहरण देखें:",
  "Load": "खोलें", "Sample data": "नमूना डेटा",
  "Sample data: fictional people, not your documents. No photos are sent. Optional explanation tools contact the server only with your consent.": "नमूना डेटा: काल्पनिक लोग, आपके दस्तावेज़ नहीं। फ़ोटो नहीं भेजे जाते। वैकल्पिक व्याख्या सुविधाएँ आपकी सहमति से ही सर्वर से संपर्क करती हैं।",
  "Step {n} of {total}": "चरण {n} / {total}", "Question {n} of {total}": "प्रश्न {n} / {total}",
  "Your situation": "आपकी स्थिति", "A few quick yes / no questions help us know what to look for.": "हाँ / नहीं के कुछ छोटे सवाल हमें बताते हैं कि क्या जाँचना है।",
  "Has your name or surname changed? (for example, after marriage)": "क्या आपका नाम या उपनाम बदला है? (जैसे शादी के बाद)",
  "Have you moved to a new address?": "क्या आपका पता बदला है?",
  "Is your date of birth different on any document?": "क्या किसी दस्तावेज़ में आपकी जन्म तिथि अलग है?",
  "a name or surname change": "नाम या उपनाम में बदलाव", "a change of address": "पते में बदलाव", "a difference in date of birth": "जन्म तिथि में अंतर",
  "We'll check for:": "हम यह जाँचेंगे:", "Yes": "हाँ", "No": "नहीं",
  "Nothing extra right now — we'll still compare the details on your documents.": "अभी कोई अतिरिक्त बात नहीं — फिर भी हम दस्तावेज़ों के विवरण मिलाएँगे।",
  "Add photos of your documents": "अपने दस्तावेज़ों की फ़ोटो जोड़ें",
  "Take a clear photo of each document. You can add up to {n}.": "हर दस्तावेज़ की साफ़ फ़ोटो लें। आप अधिकतम {n} फ़ोटो जोड़ सकते हैं।",
  "Document type": "दस्तावेज़ का प्रकार", "Choose a document type": "दस्तावेज़ का प्रकार चुनें",
  "Aadhaar": "आधार", "PAN": "पैन", "PAN card": "पैन कार्ड", "Bank passbook": "बैंक पासबुक", "Class 10 marksheet": "कक्षा 10 की अंकतालिका",
  "Marriage certificate": "विवाह प्रमाणपत्र", "Other (for example, land record)": "अन्य (जैसे ज़मीन का रिकॉर्ड)", "Other document": "अन्य दस्तावेज़", "Document": "दस्तावेज़",
  "Tap to add a photo": "फ़ोटो जोड़ने के लिए दबाएँ", "or drag and drop it here": "या यहाँ खींचकर छोड़ें",
  "Remove {name}": "{name} हटाएँ", "Preview of {name}": "{name} की झलक",
  "Add at least one photo of your document to continue.": "आगे बढ़ने के लिए दस्तावेज़ की कम से कम एक फ़ोटो जोड़ें।",
  "Please choose a document type for each photo.": "हर फ़ोटो के लिए दस्तावेज़ का प्रकार चुनें।",
  "Please tick the consent box to continue.": "आगे बढ़ने के लिए सहमति के बॉक्स पर निशान लगाएँ।",
  "I agree to send my document photos to the KaagazMitra server for extraction. In live mode, Google Gemini, a cloud AI provider, processes their contents. Provider retention depends on its terms; do not assume immediate deletion. I can choose not to continue.": "मैं विवरण पढ़ने के लिए अपने दस्तावेज़ों की फ़ोटो KaagazMitra सर्वर पर भेजने की सहमति देता/देती हूँ। लाइव मोड में क्लाउड AI प्रदाता Google Gemini उनकी सामग्री संसाधित करता है। प्रदाता डेटा कितने समय रखता है, यह उसकी शर्तों पर निर्भर है; तुरंत मिटने की धारणा न रखें। मैं आगे न बढ़ने का विकल्प चुन सकता/सकती हूँ।",
  "Reading…": "पढ़ रहे हैं…", "Reading your documents…": "आपके दस्तावेज़ पढ़ रहे हैं…", "Read": "पढ़ लिया",
  "Try again for {n} documents": "{n} दस्तावेज़ों के लिए फिर कोशिश करें", "We couldn't read {n} documents.": "हम {n} दस्तावेज़ नहीं पढ़ पाए।",
  "The others are saved. Only the ones we couldn't read will be sent again.": "बाकी पढ़े गए विवरण इस सत्र में रखे हैं। केवल न पढ़े गए दस्तावेज़ दोबारा भेजे जाएँगे।",
  "All documents are already read. Continue will not send them again.": "सभी दस्तावेज़ पढ़ लिए गए हैं। आगे बढ़ने पर वे दोबारा नहीं भेजे जाएँगे।",
  "Couldn't read this one.": "यह दस्तावेज़ नहीं पढ़ पाए।", "{n} of {total}": "{n} / {total}",
  "Check what we read": "पढ़े गए विवरण जाँचें",
  "Look at each detail. If something is wrong, tap it and type it exactly as printed on your document.": "हर विवरण देखें। गलत हो तो उसे दबाकर वही लिखें जो दस्तावेज़ पर छपा है।",
  "{n} details are marked “Please check this”.": "{n} विवरणों पर “कृपया जाँचें” का निशान है।",
  "There are no documents to review. Go back and add a photo.": "जाँचने के लिए कोई दस्तावेज़ नहीं है। वापस जाकर फ़ोटो जोड़ें।",
  "We didn't find a name, date or address on this document.": "इस दस्तावेज़ पर नाम, तिथि या पता नहीं मिला।",
  "Other details": "अन्य विवरण", "Checking…": "जाँच रहे हैं…", "Checking your documents…": "आपके दस्तावेज़ जाँच रहे हैं…",
  "Looks right - check my documents": "ठीक है — मेरे दस्तावेज़ जाँचें",
  "Name": "नाम", "Date of birth": "जन्म तिथि", "Father's name": "पिता का नाम", "Spouse's name": "पति/पत्नी का नाम", "Address": "पता", "Gender": "लिंग",
  "Aadhaar number": "आधार संख्या", "Pan number": "पैन संख्या", "Account number": "खाता संख्या",
  "Please check this": "कृपया जाँचें", "We couldn't read this clearly. Please type it.": "यह साफ़ नहीं पढ़ पाए। कृपया लिखें।",
  "We read:": "हमने पढ़ा:", "(nothing readable)": "(कुछ पढ़ने योग्य नहीं)", "(none)": "(नहीं)", "In English letters": "अंग्रेज़ी अक्षरों में",
  "You changed the value above. Please update the English letters too.": "आपने ऊपर का विवरण बदला है। अंग्रेज़ी अक्षरों वाला विवरण भी बदलें।", "Read from:": "यहाँ से पढ़ा:",
  "Your results": "आपके परिणाम", "Your readiness": "आपकी तैयारी", "What we compared": "हमने क्या मिलाया", "What you can do next": "अब आप क्या कर सकते हैं",
  "Correction path": "सुधार का क्रम", "Please confirm at the issuing office": "कृपया जारी करने वाले कार्यालय में पुष्टि करें", "Sources": "स्रोत",
  "Matches": "मेल खाता है", "Possibly the same": "शायद एक ही है", "Different": "अलग है", "Couldn't verify": "पुष्टि नहीं हो सकी",
  "May stop the application": "आवेदन में बाधा हो सकती है", "Needs a supporting document": "सहायक दस्तावेज़ चाहिए", "Confirm at the office": "कार्यालय में पुष्टि करें", "Not relevant for this service": "इस सेवा के लिए प्रासंगिक नहीं",
  "Your documents look ready for the checks we could verify.": "जिन जाँचों की पुष्टि हो सकी, उनके अनुसार दस्तावेज़ तैयार लगते हैं।",
  "We didn't find anything in the verified rules that should stop your application.": "पुष्टि किए गए नियमों में आवेदन रोकने वाली बात नहीं मिली।",
  "Some supporting documents may be needed.": "कुछ सहायक दस्तावेज़ों की ज़रूरत हो सकती है।",
  "A few details differ between your documents. The guidance below explains what may help.": "दस्तावेज़ों में कुछ विवरण अलग हैं। नीचे दी गई सलाह मदद कर सकती है।",
  "An issue needs attention before applying.": "आवेदन से पहले एक बात पर ध्यान देना ज़रूरी है।",
  "A verified rule for this service applies to one of the differences below. Start with the steps on this page.": "इस सेवा का एक पुष्टि किया गया नियम नीचे दिए अंतर पर लागू होता है। इस पृष्ठ के चरणों से शुरू करें।",
  "We couldn't verify every requirement yet.": "अभी हर ज़रूरत की पुष्टि नहीं हो सकी।",
  "Some details could not be checked against verified rules. Please confirm them at the issuing office.": "कुछ विवरण पुष्टि किए गए नियमों से नहीं जाँचे जा सके। जारी करने वाले कार्यालय में पुष्टि करें।",
  "This is guidance, not a guarantee. The office makes the final decision.": "यह मार्गदर्शन है, गारंटी नहीं। अंतिम निर्णय कार्यालय लेता है।",
  "We don't have verified, source-linked rules for this service yet, so we can't say whether you are ready. We only compared your documents with each other.": "अभी इस सेवा के लिए स्रोत सहित पुष्टि किए गए नियम नहीं हैं। इसलिए तैयारी की पुष्टि नहीं कर सकते। हमने केवल दस्तावेज़ आपस में मिलाए हैं।",
  "We didn't find anything to report. This can happen when there was only one document, or no details could be compared.": "बताने के लिए कोई परिणाम नहीं मिला। ऐसा एक ही दस्तावेज़ होने या विवरण न मिल पाने पर हो सकता है।",
  "There were no details to compare across your documents.": "दस्तावेज़ों में मिलाने योग्य विवरण नहीं मिले।", "Nothing to do right now.": "अभी कोई अगला कदम नहीं बताया गया है।",
  "Compared details: {total}. Need a closer look: {n}.": "मिलाए गए विवरण: {total}। ध्यान से देखने वाले: {n}।",
  "No values were returned for this detail.": "इस विवरण के लिए कोई मान नहीं मिला।", "Not readable": "पढ़ने योग्य नहीं",
  "A difference doesn't automatically mean your application will be rejected.": "अंतर का मतलब यह नहीं कि आवेदन ज़रूर अस्वीकार होगा।",
  "Differences explained": "अंतर का अर्थ", "Why was this flagged?": "इसे क्यों चिह्नित किया गया?", "How we compared this": "इसे कैसे मिलाया गया",
  "Verified rule ·": "पुष्टि किया गया नियम ·", "Not verified · confirm at the office": "पुष्टि नहीं हुई · कार्यालय में पूछें",
  "No verified correction steps": "सुधार के पुष्टि किए गए चरण नहीं हैं",
  "We don't have a verified correction path for this result. That's okay: the issuing office can tell you exactly what to do, if anything.": "इस परिणाम के लिए सुधार का पुष्टि किया गया क्रम नहीं है। जारी करने वाला कार्यालय बता सकता है कि कुछ करना है या नहीं।",
  "These steps depend on each other. Ask the issuing office which to do first.": "ये चरण एक-दूसरे पर निर्भर हैं। कार्यालय से पूछें कि पहले कौन-सा करें।",
  "Correction steps": "सुधार के चरण", "Step {n}": "चरण {n}", "Prerequisites:": "पहले ज़रूरी:", "None": "कोई नहीं", "Do after {steps}": "{steps} के बाद करें", "Rule:": "नियम:",
  "The order for this step is not certain.": "इस चरण का क्रम निश्चित नहीं है।", "Nothing extra to confirm for this result.": "इस परिणाम के लिए कोई अतिरिक्त सवाल नहीं है।",
  "We can't answer these for you. Some official instructions may differ or are not verified yet, so the issuing office is the right place to ask.": "हम इनकी पुष्टि नहीं कर सकते। कुछ आधिकारिक निर्देश अलग हो सकते हैं या अभी जाँचे नहीं गए हैं। जारी करने वाले कार्यालय से पूछें।",
  "Verified guidance": "पुष्टि किया गया मार्गदर्शन", "Not verified": "पुष्टि नहीं हुई",
  "No finding in this result is backed by a verified rule.": "इस परिणाम की कोई बात पुष्टि किए गए नियम पर आधारित नहीं है।", "No unverified findings.": "कोई अपुष्ट निष्कर्ष नहीं है।",
  "Findings with a rule: {n}.": "नियम पर आधारित निष्कर्ष: {n}।", "Findings without a verified rule: {n}. Please confirm at the issuing office.": "पुष्टि किए गए नियम के बिना निष्कर्ष: {n}। कार्यालय में पुष्टि करें।",
  "No official sources were linked to this result. Please confirm the requirements with the issuing office.": "इस परिणाम के साथ आधिकारिक स्रोत नहीं मिले। कार्यालय से ज़रूरतों की पुष्टि करें।",
  "Official websites linked to this result:": "इस परिणाम से जुड़े आधिकारिक वेबसाइट लिंक:", "(opens in a new tab)": "(नए टैब में खुलेगा)",
  "We can't reach the server right now. Please check that it is running and try again.": "अभी सर्वर से संपर्क नहीं हो पा रहा। कृपया बाद में फिर कोशिश करें।",
  "We can't reach the server right now. Please try again later, or turn on Demo to try a sample person.": "अभी सर्वर से संपर्क नहीं हो पा रहा। बाद में कोशिश करें या डेमो में काल्पनिक उदाहरण देखें।",
  "This step is not available on the server yet.": "यह सुविधा अभी सर्वर पर उपलब्ध नहीं है।",
  "The server could not accept this request.": "सर्वर यह अनुरोध स्वीकार नहीं कर पाया।", "The server sent a reply we didn't expect.": "सर्वर का उत्तर अपेक्षित प्रारूप में नहीं है।",
  "Something went wrong. Please try again in a moment.": "कुछ गड़बड़ हुई। थोड़ी देर में फिर कोशिश करें।",
  "Got a rejection message?": "आवेदन अस्वीकार होने का संदेश मिला?", "Paste the message": "संदेश यहाँ पेस्ट करें",
  "Remove names, addresses and contact details before sending. Common identity numbers are hidden below; check the preview yourself.": "भेजने से पहले नाम, पता और संपर्क विवरण हटाएँ। सामान्य पहचान संख्याएँ नीचे छिपाई गई हैं; झलक स्वयं जाँचें।",
  "Text that will be sent": "यह पाठ भेजा जाएगा", "Explain this message": "इस संदेश का अर्थ बताएँ", "Working…": "काम चल रहा है…",
  "I agree to send the preview text to the server, which may use cloud AI to explain it.": "मैं झलक में दिखाया पाठ सर्वर को भेजने की सहमति देता/देती हूँ। अर्थ समझाने के लिए क्लाउड AI का उपयोग हो सकता है।",
  "What this message may mean": "इस संदेश का संभावित अर्थ", "Possible reasons": "संभावित कारण", "Possible related field": "संभवतः संबंधित विवरण",
  "No related field was identified.": "संबंधित विवरण की पहचान नहीं हुई।",
  "The API does not return a linked comparison finding or official evidence. We have not inferred a link to your check.": "API संबंधित तुलना-निष्कर्ष या आधिकारिक प्रमाण नहीं देता। हमने आपकी जाँच से कोई संबंध नहीं माना है।",
  "This is an interpretation, not the official rejection reason. Confirm with the issuing office before making changes.": "यह एक व्याख्या है, आधिकारिक अस्वीकृति का कारण नहीं। बदलाव करने से पहले कार्यालय से पुष्टि करें।",
  "The interpretation is unclear. Please ask the issuing office what this message means.": "अर्थ स्पष्ट नहीं है। कार्यालय से पूछें कि इस संदेश का क्या अर्थ है।",
  "Demo response — canned example, not an analysis of your message.": "डेमो उत्तर — तैयार उदाहरण, आपके संदेश का विश्लेषण नहीं।",
  "Live B4 support is not implemented in the checked-in backend. No live result will be substituted with a demo.": "मौजूदा बैकएंड में लाइव B4 सुविधा नहीं बनी है। लाइव परिणाम की जगह डेमो नहीं दिखाया जाएगा।",
  "Download my action plan": "मेरी कार्य-योजना डाउनलोड करें", "Open in new tab": "नए टैब में खोलें", "Download HTML file": "HTML फ़ाइल डाउनलोड करें",
  "Use your browser's Print menu to print or Save as PDF. Review the report before sharing it.": "ब्राउज़र के प्रिंट विकल्प से छापें या PDF के रूप में सहेजें। साझा करने से पहले रिपोर्ट जाँचें।",
  "I agree to send a copy of this check, with identity numbers hidden, to the server to make a report. Cloud AI may process the remaining text.": "मैं पहचान संख्याएँ छिपाकर इस जाँच की प्रति रिपोर्ट बनाने के लिए सर्वर पर भेजने की सहमति देता/देती हूँ। शेष पाठ क्लाउड AI संसाधित कर सकता है।",
  "Demo report — the server summary is a fixed Rahim example and may not match this check.": "डेमो रिपोर्ट — सर्वर का सारांश Rahim का तैयार उदाहरण है और इस जाँच से अलग हो सकता है।",
  "Action plan": "कार्य-योजना", "Readiness summary": "तैयारी का सारांश", "Findings and evidence": "निष्कर्ष और प्रमाण", "Unresolved questions": "अनसुलझे प्रश्न", "Official sources": "आधिकारिक स्रोत", "Date": "तिथि", "Disclaimer": "अस्वीकरण",
  "No information returned.": "कोई जानकारी नहीं मिली।", "Server summary": "सर्वर का सारांश", "Current check": "मौजूदा जाँच", "Sample check — not a live assessment.": "नमूना जाँच — लाइव आकलन नहीं।",
  "Translate explanations": "व्याख्याओं का अनुवाद करें",
  "I agree to send protected explanation text to the server for Hindi translation, possibly using cloud AI. Known document values are replaced with placeholders. Do not include extra personal information.": "मैं सुरक्षित किए गए व्याख्या-पाठ को हिंदी अनुवाद के लिए सर्वर भेजने की सहमति देता/देती हूँ। क्लाउड AI का उपयोग हो सकता है। ज्ञात दस्तावेज़ विवरणों की जगह संकेत लगाए जाते हैं। अतिरिक्त निजी जानकारी न जोड़ें।",
  "Original (English)": "मूल पाठ (अंग्रेज़ी)", "Translating…": "अनुवाद हो रहा है…",
  "Translation isn't available right now. The original English is shown.": "अभी अनुवाद उपलब्ध नहीं है। मूल अंग्रेज़ी पाठ दिखाया गया है।",
  "Demo translation placeholder — no Hindi translation was returned. Original English is shown.": "डेमो अनुवाद संकेत — हिंदी अनुवाद नहीं मिला। मूल अंग्रेज़ी पाठ दिखाया गया है।",
  "English explanations remain unchanged until you consent to translation.": "अनुवाद की सहमति मिलने तक अंग्रेज़ी व्याख्याएँ नहीं बदलेंगी।",
  "Retry": "फिर कोशिश करें", "Checking server…": "सर्वर जाँच रहे हैं…",
} satisfies Record<string, string>;
export type LabelKey = keyof typeof hindi;

export function translateLabel(text: string, language: Language, params: Record<string, string | number> = {}): string {
  const label = language === "hi" ? hindi[text as LabelKey] ?? text : text;
  return label.replace(/\{(\w+)\}/g, (token, key: string) => String(params[key] ?? token));
}

let language: Language = "en";
try { if (localStorage.getItem("kaagazmitra-language") === "hi") language = "hi"; } catch { /* storage is optional */ }
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
  try { localStorage.setItem("kaagazmitra-language", next); } catch { /* private browsing */ }
  listeners.forEach((listener) => listener());
}
if (typeof document !== "undefined") document.documentElement.lang = language;

export function useI18n() {
  const lang = useSyncExternalStore(subscribe, () => language);
  return { lang, setLang: setLanguage, t: (text: string, params?: Record<string, string | number>) => translateLabel(text, lang, params) };
}