const fs = require('fs');


const dbRouteBase = './db'

function readfilePromise(path, encoding='utf-8') {
    return new Promise((resolve, reject) => {
        fs.readFile(path, encoding, (err, data) => {
            if (err) {
                reject(err);
            } else {
                resolve(data);
            }
        })
    })
}

function writeFilePromise(path, data, encoding='utf-8') {
    return new Promise((resolve, reject) => {
        fs.writeFile(path, data, encoding, (err) => {
            if (err) reject(err);
            else resolve();
        })
    })
}

async function getFile(filename) {
    const file = await readfilePromise(`${dbRouteBase}/${filename}.json`);
    const data = JSON.parse(file);

    return data;
}


async function hasAccess(organizationId, userId) {
    let hasAccess = false;
    const orgFile = await readfilePromise(`${dbRouteBase}/Organizations.json`);
    const orgData = JSON.parse(orgFile);

    const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization) {
        return {
            message: "Org not found"
        }
    }


    if (organization.admin === userId) {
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
    readfilePromise,
    writeFilePromise,
    hasAccess,
    getFile
}