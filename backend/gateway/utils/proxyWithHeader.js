import proxy from "express-http-proxy"

const createProxyErrorHandler = (serviceName) => (err, res, next) => {
    console.error(`Gateway proxy error to ${serviceName} service:`, err.code || err.message)
    if (res.headersSent) {
        return next(err)
    }
    return res.status(502).json({
        message: `${serviceName} service unavailable`,
        error: err.code || err.message
    })
}

const proxyWithHeader = (serviceUrl, serviceName = "Downstream") => {
    return proxy(serviceUrl, {
        proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
            if (srcReq.user?.userId) {
                proxyReqOpts.headers["x-user-id"] = String(srcReq.user.userId)
            }
            return proxyReqOpts
        },
        proxyErrorHandler: createProxyErrorHandler(serviceName)
    })
}

export { createProxyErrorHandler }
export default proxyWithHeader
