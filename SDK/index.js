import { env } from "./config/config";
import { getCookie, setCookie, generateRandomPassword, apiKey } from "./services/utilities";

(function () {



    function getUserInfo() {
        let loginUserInfo = {
            ssoId: null,
            userName: null,
            emailid: null
        }
        if (getCookie('oauth_user')) {
            let getOuthUserData = getCookie('oauth_user');
            let userData = (typeof getOuthUserData != 'undefined') ? JSON.parse(getCookie('oauth_user')) : {};
            loginUserInfo.ssoId = userData["refs_id"] || null;
            loginUserInfo.userName = userData["user_first_name"] || userData["user_name"].slice(0, userData["user_name"].indexOf('@'));
            loginUserInfo.emailid = userData['user_email'] || null
        }
        return loginUserInfo;
    }



    const chat360Init = () => {
        let isLogin = false;
        let isSubscribed = false;

        (function (botId) { // bot init code start
            if (getCookie('access_token')) {
                isLogin = true;
            }

            if (getCookie('ev_user_state')) {
                isSubscribed = getCookie('ev_user_state') === "subscriber" ? true : false;
            }
            else {
                if (getCookie('oauth_user')) {
                    let dataOauth = JSON.parse(getCookie('oauth_user'));
                    isSubscribed = dataOauth.user_roles.length ? true : false;
                }
            }

            window.Chat360Settings = {
                "isloggedIn": isLogin,
                "ssid": getUserInfo().ssoId,
                "issubscribed": isSubscribed,
                "name": getUserInfo().userName,
                "emailid": getUserInfo().emailid
            };

            var s = document.createElement("script");
            s.async = true;
            s.type = 'text/javascript';
            s.src = `${env.chatBotUrl}widget/chatbox/common_scripts/script.js`;
            s.onload = function () {
                window.loadChat360Bot(botId);
            };
            s.onerror = function (err) {
                console.error(err);
            };
            document.body.appendChild(s);
        })(env.chatBotId); // bot init code end
    }



    function checkUserRegisterOrNot(email) {
        window.user_info.user_email = email;
        window.user_info.passCode = generateRandomPassword(8);
        let userData = {
            "user_reg_channel": "w",
            "setDefaultPN": 1,
            "user_email": window.user_info.user_email,
            "last_name": '',
            "user_email_verified": 1,
            "loginwith": {
                "source_type": "web",
                "source": "evolok",
                "source_key": "chat360_iframe"
            },
            "first_name": '',
            "skip_check": 1,
            "user_password": window.user_info.passCode,
            "nl_data": "29_6",
            "inboundurl": window.location.href,
            "outboundurl": window.location.href,
            "user_source": window.location.host
        }

        fetch(`${env.apiPath}api/v2/sso/user`, {
            method: 'POST',
            headers: {
                "X-API-KEY": apiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        }).then(response => {
            if (response.status === 201) {
                userBotLogin();
            }
            else if (response.status === 409) {
                generateOTP()
            }
        })
    }


    function generateOTP() {

        let data = {
            "user_mobile": window.user_info.user_email,
            "action_type": "otplogin"
        }
        fetch(`${env.apiPath}api/v2/sso/otp/`, {
            method: 'POST',
            headers: {
                "X-API-KEY": apiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        }).then(response => {
            if (response.status === 200) {
                document.querySelector('.chat360__chatbox').querySelector('iframe').contentWindow.postMessage({ type: 'CHAT360_WINDOW_EVENT', data: { "flow": "ask_otp" } }, "https://app.chat360.io");
                console.log("ask_otp")
                console.log("otp generate");
            }
        })
    }

    function otpVerify(otp) {
        fetch(`${env.apiPath}api/v2/sso/otp?loginwith=w&user_mobile=${user_info.user_email}&user_otp=${otp}&action_type=otplogin`, {
            method: 'GET',
            headers: {
                "X-API-KEY": apiKey,
                'Content-Type': 'application/json'
            },
        }).then(response => {
            // let is_otp_verified = false;
            if (response.status === 200) {
                response.json().then(res => {
                    setCookie('access_token', res['token'], 1);
                    window.Chat360Settings.isloggedIn = true;
                    window.Chat360Settings.ssid = res['data']['user']['refs_id'];
                    window.Chat360Settings.name = res['data']['user']['user_first_name'] || res['data']['user']['user_email'].slice(0, res['data']['user']['user_email'].indexOf('@'));
                    window.Chat360Settings.emailid = res['data']['user']['user_email'];
                })
                console.log("otp verified.")
                setTimeout(function(){
                    document.querySelector('.chat360__chatbox').querySelector('iframe').contentWindow.postMessage({ type: 'CHAT360_WINDOW_EVENT', data: { "is_otp_verified": "true", "user_name": window.Chat360Settings.name } }, "https://app.chat360.io");
                }, 1000)
            }
            else if (response.status !== 200) {
                document.querySelector('.chat360__chatbox').querySelector('iframe').contentWindow.postMessage({ type: 'CHAT360_WINDOW_EVENT', data: { "is_otp_verified": false } }, "https://app.chat360.io");
            }
        })
    }


    function userBotLogin() {
        let loginData = {
            "user_email": window.user_info.user_email,
            "user_password": window.user_info.passCode,
            "loginwith": { "source_type": "web", "source": "", "source_key": "web" },
            "user_reg_channel": "w",
            "p_user_password": window.user_info.passCode,
            "user_ip_addr": window.sessionStorage.getItem('ua_geoip_location') ? JSON.parse(window.sessionStorage.getItem('ua_geoip_location'))['ip'] : '',
            "inboundurl": window.location.href,
            "outboundurl": window.location.href,
            "client_id": 'fe-prelaunch-stag',
            "response_type": 'code',
            "redirect_uri": window.location.href,
            "request_uri": window.location.href,
            "state": '87dEN2',
            "user_source": window.location.href
        }

        fetch(`${env.apiPath}/api/v2/sso/login`, {
            method: 'POST',
            headers: {
                "X-API-KEY": apiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        }).then(response => {
            if (response.status === 200) {
                response.json().then(res => {
                    setCookie('access_token', res['token'], 1);
                    window.Chat360Settings.isloggedIn = true;
                    window.Chat360Settings.name = window.user_info.user_email.slice(0, window.user_info.user_email.indexOf('@'));
                    window.Chat360Settings.ssid = res['data']['user']['refs_id'];
                    window.Chat360Settings.emailid = res['data']['user']['user_email'];
                    document.querySelector('.chat360__chatbox').querySelector('iframe').contentWindow.postMessage({ type: 'CHAT360_WINDOW_EVENT', data: { "flow": "plan" } }, "https://app.chat360.io");
                })
            }
        })

    }


    if (window.location.host.match("indianexpress.com") || window.location.host.match(".indianexpress.com")) {
        setTimeout(function () {
            let countryIsoCode = JSON.parse(sessionStorage.getItem("ua_geoip_location"))['countryIsoCode'];
            if(countryIsoCode === 'IN'){
                chat360Init();
            }
            window.user_info = {
                "passCode": "",
                "user_email": ""
            }
            window.addEventListener('message', (event) => {
                const trustedOrigin = window.location.origin; // Replace with your iframe's origin

                const messageType = event.data?.type;

                console.log("messageType", messageType)

                if (messageType === 'iframeLoaded') {
                    console.log("Parent received message: iframeLoaded");

                    // Retrieve cookies from the parent document
                    const cookies = getCookie('access_token') || '';

                    // Send cookies back to the iframe
                    event.source.postMessage({ type: 'cookies', data: cookies }, trustedOrigin);
                    console.log("Parent sent cookies:", cookies);
                }

                if (event.data.data && event.data.data.email && event.data.type === "CHAT360_WINDOW_EVENT") {
                    checkUserRegisterOrNot(event.data.data.email);
                    console.log("check user register")
                }

                if (event.data.data && event.data.data.type === "otp" && event.data.type === "CHAT360_WINDOW_EVENT") {
                    // alert(event.data.data.otp);
                    // userBotLogin(event.data.data.otp);
                    otpVerify(event.data.data.otp)
                }

                if (messageType === 'thankyou_pageclicked') {
                    window.location.href = '/';
                }

                console.log("CHAT360_WINDOW_EVENT01", event.data?.type)
                console.log("CHAT360_WINDOW_EVENT02", event.data.data)
                console.log("CHAT360_WINDOW_EVENT03", event)

            });

            setTimeout(function () {
                if (document.querySelector('.chat360__btn')) {
                    document.querySelector('.chat360__btn').click();
                }
            }, 2000)
        }, 28000)
    }
})()
