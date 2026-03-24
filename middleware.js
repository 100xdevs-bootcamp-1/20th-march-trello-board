const jwt = require("jsonwebtoken");
const { readfilePromise } = require("./helper.js")

function authMiddleware(req, res, next) {
    const token = req.headers.token; // jwt

    const decoded = jwt.verify(token, "attlasiationsupersecret123123password");
    const userId = decoded.userId;
    if (userId) {
        req.userId = userId;
        next();
    } else {
        res.status(403).json({
            message: "Token was incorrect"
        })
    }
}

async function hasAccess(organizationId) {
    const dbRouteBase = './db'
    let hasAccess = false;
    const orgFile = await readfilePromise(`${dbRouteBase}/Organizations.json`);
    const orgData = JSON.parse(orgFile);

    const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization) {
        res.status(411).json({
            message: "Org Not found"
        })
    }


    if (organization.admin === req.userId) {
        hasAccess = true;
    } else {
        const isMember = organization.members.includes(req.userId);
        if (isMember) {
            hasAccess = true;
        }
    }

    return hasAccess
}

module.exports = {
    authMiddleware: authMiddleware
}