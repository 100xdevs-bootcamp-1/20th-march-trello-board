const express = require("express");
const jwt = require("jsonwebtoken");
const { authMiddleware } = require("./middleware")
const { readfilePromise, writeFilePromise, hasAccess, getFile } = require('./helper.js')

const dbRouteBase = './db'


const app = express();
app.use(express.json());

// Auth Routes
app.post("/signup", async (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    try {

        const data = await getFile("Users");
        console.log(data)
        const userExists = data.USERS.find(u => u.username === username);
        if (userExists) {
            res.status(411).json({
                message: "User with this username already exists"
            })
            return;
        }

        data.USERS.push({
            username,
            password,
            id: ++data.USERS_ID
        })

        await writeFilePromise(`${dbRouteBase}/Users.json`, JSON.stringify(data, null, 2));

        res.json({
            message: "You have signed up successfully"
        })

    } catch (err) {
        console.error(err)
    }

})

app.post("/signin", async (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    try {
        const dbRoute = './db/Users.json';
        const data = await getFile("Users");
        const userExists = data.USERS.find(u => u.username === username && u.password === password);
        if (!userExists) {
            res.status(403).json({
                message: "Incorrect credentials"
            })
        }
    
        const token = jwt.sign({
            userId: userExists.id
        }, "attlasiationsupersecret123123password");
        // create a jwt for the user
        
        console.log("Signed in successfully!")
        res.json({
            token
        })
    } catch (err) {
        if (err) {
            console.error(err);
        }
    }
})

// Org Routes
// AUTHENTICATED ROUTE - MIDDLEWARE
app.post("/organization", authMiddleware, async (req, res) => {
    const userId = req.userId;

    try {
        const data = await getFile("Organizations");

        data.ORGANIZATIONS.push({
            id: ++data.ORGANIZATION_ID,
            title: req.body.title,
            description: req.body.description,
            admin: userId,
            members: []
        })

        // write file
        await writeFilePromise(`${dbRouteBase}/Organizations.json`, JSON.stringify(data, null, 2));
    
        res.json({
            message: "Org created",
            id: data.ORGANIZATION_ID
        })
    } catch (err) {
        console.error(err)
    }
})

app.get("/organization", authMiddleware, async (req, res) => {
    const userId = req.userId
    const organizationId = parseInt(req.body.organizationId); // "1"

    try {
        const orgData = await getFile("Organizations");

        const userData = await getFile("Users");

        console.log(organizationId)
        const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);
        if (!organization || organization.admin !== userId) {
            res.status(411).json({
                message: "Either this org doesnt exist or you are not an admin of this org"
            })
            return
        }
    
        res.json({
            organization: {
                ...organization,
                members: organization.members.map(memberId => {
                    const user = userData.USERS.find(user => user.id === memberId);
                    return {
                        id: user.id,
                        username: user.username
                    }
                })
            }
        })
        
    } catch(err) {
        console.error(err);
    }
})

app.post("/members/add", authMiddleware, async (req, res) => {
    const userId = req.userId;
    const organizationId = req.body.organizationId;
    const memberUsername = req.body.memberUsername;

    try {
        console.log(organizationId, memberUsername)
        const orgData = await getFile("Organizations");
        const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);

        const userData = await getFile("Users");


        if (!organization || organization.admin !== userId) {
            res.status(411).json({
                message: "Either this org doesnt exist or you are not an admin of this org"
            })
            return
        }

        const memberUser = userData.USERS.find(u => u.username === memberUsername);

        if (!memberUser) {
            res.status(411).json({
                message: "No user with this username exists in our db"
            })
            return
        }

        organization.members.push(memberUser.id);
        
        // write orgFile
        await writeFilePromise(`${dbRouteBase}/Organizations.json`, JSON.stringify(orgData, null, 2));
        res.json({
            message: "New member added!"
    })
    } catch (err) {
        console.error(err)
    }
 
})


app.delete("/members", authMiddleware, async (req, res) => {
    const userId = req.userId;
    const organizationId = parseInt(req.body.organizationId)
    const memberUsername = req.body.memberUsername;

    try {

        const orgData = await getFile("Organizations");
        const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);

        const userData = await getFile("Users");
    
        if (!organization || organization.admin !== userId) {
            res.status(411).json({
                message: "Either this org doesnt exist or you are not an admin of this org"
            })
            return
        }
    
        const memberUser = userData.USERS.find(u => u.username === memberUsername);
        if (!memberUser) {
            res.status(411).json({
                message: "No user with this username exists in our db"
            })
            return
        }
        
        // bug: earlier filtering the array with obeject but the array consists of int element.
        // chaning it to userId instead of user.id fixed the bug
        organization.members = organization.members.filter(userId => userId !== memberUser.id);
        console.log(organization.members)


        // write org file
        await writeFilePromise(`${dbRouteBase}/Organizations.json`, JSON.stringify(orgData, null, 2));
        res.json({
            message: "member deleted!"
        })
    } catch (err) {
        console.error(err);
    }
})


// Board Routes
app.get("/boards", authMiddleware,  async (req, res) => {
    // all boards of an org
    const organizationId = req.body.organizationId;

    if (!organizationId) {
        res.status(411).json({
            message: "Organization Id missing"
        })
    }

    try {
        const orgData = await getFile("Organizations");
        const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);
        const isPermitted = hasAccess(organization.id, req.userId);

        if (isPermitted) {
            const data = await getFile("Boards");

            const boards = data.BOARDS.filter(board => board.organizationId === organizationId);

            res.status(200).json({
                boards
            })
        } else {
            res.status(403).json({
                message: "you don't have access to this org"
            })
        }

    } catch (err) {
        console.error(err)
    }
})

app.post("/boards", authMiddleware,  async (req, res) => {
    const title = req.body.title;
    const organizationId = parseInt(req.body.organizationId);

    if (!title || !organizationId) res.status(411).json({
        message: "Missing Inputs"
    })

    try {
        const orgData = await getFile("Organizations");
        const organization = orgData.ORGANIZATIONS.find(org => org.id === organizationId);
        const isPermitted = hasAccess(organization.id, req.userId);

        if (isPermitted) {
            const data = await getFile("Boards");

            // create a board
            data.BOARDS.push({
                id: ++data.BOARDS_ID,
                title,
                organizationId: organization.id

            })

            // write file
            await writeFilePromise(`${dbRouteBase}/Boards.json`, JSON.stringify(data, null, 2));

            res.status(200).json({
                message: "Board Created Successfully",
                boardId: data.BOARDS_ID
            })
        } else {
            res.status(401).json({
                message: "You don't have access!"
            })
        }

    } catch (err) {
        console.error(err);
    }
})

app.delete("/boards/:id", authMiddleware,  async (req, res) => {
    const boardId = parseInt(req.params.id);

    try {
        // check if boards exists
        let data = await getFile("Boards");

        const board = data.BOARDS.find(b => b.id === boardId);

        if (!board) {
            res.status(404).json({
                message: "Board bot found!"
            })
        }

    
        const orgData = await getFile("Organizations");

        const organization = orgData.ORGANIZATIONS.find(org => org.id === board.organizationId);

        if (!organization) {
            res.status(411).json({
                message: "Org Not found"
            })
        }

        const isPermitted = hasAccess(organization.id, req.userId);

        if (!isPermitted) {
            res.status(411).json({
                message: "You don't has access to delete this board"
            })
        } else {
            const boards = data.BOARDS.filter(board => board.id !== boardId);
            data.BOARDS = boards;
            await writeFilePromise(`${dbRouteBase}/Boards.json`, JSON.stringify(data, null, 2));
            res.status(200).json({
                message: `${board.title} board deleted successfully!`
            })
        }
        
    } catch (err) {
        console.error(err)
    }
})


// Issues Routes
app.get("/issues", authMiddleware,  async (req, res) => {
    const boardId = req.body.boardId;

    try {
        // get all issues under the board
        const file = await readfilePromise(`${dbRouteBase}/Issues.json`);
        const data = getFile("Issues");

        const issues = data.ISSUES.filter(issue => issue.boardId == boardId);

        res.status(200).json({
            issues
        })
    } catch (err) {
        console.error(err);
    }

})


app.put("/issues/:id/:status", authMiddleware,  async (req, res) => {
    const issueId = parseInt(req.params.id);
    const newStatus = req.params.status
    try {
        const validStatus = ['new', 'working', 'done'];

        if (!validStatus.includes(newStatus)) {
            return res.status(400).json({
                message: "Not a valid status"
            })
        }

        const data = await getFile("Issues");
        // todo
        const issue = data.ISSUES.find(i => i.id === issueId);

        const boards = await getFile("Boards");
        const board = boards.BOARDS.find(b => b.id === issue.boardId);

        const orgs = await getFile("Organizations");
        const org = orgs.ORGANIZATIONS.find(o => o.id === board.organizationId)

        const isPermitted = hasAccess(org.id, req.userId);

        if (isPermitted) {
            issue.status = newStatus;

            await writeFilePromise(`${dbRouteBase}/Issues.json`, JSON.stringify(data, null, 2));
            res.status(200).json({
                message: `${issue.title} status has been changed to ${newStatus}`
            })
        }
        

    } catch (err) {
        console.error(err)
    }
})

app.delete("/issues/:id", authMiddleware, async (req, res) => {
    try {
        const issueId = parseInt(req.params.id);
        const organizationId = req.body.organizationId;

        const data = await getFile("Issues");

        const issue = data.ISSUES.find(i => i.id === issueId);
        if (issue) {
            const isPermitted = hasAccess(organizationId, req.userId);

            if (isPermitted) {
                // delete actually
                data.ISSUES = data.ISSUES.filter(i => i.id !== issueId);
                console.log(data);
                await writeFilePromise(`${dbRouteBase}/Issues.json`, JSON.stringify(data, null, 2));
                return res.status(200).json({
                    message: `${issue.title} issue has been deleted`
                })
            }
        } else {
            res.status(400).json({
                message: "Something went wrong"
            })
        }
        
    } catch (err) {
        console.error(err)
    }
})

app.post("/issues", authMiddleware, async (req, res) => {
    const title = req.body.title;
    const boardId = req.body.boardId;
    const organizationId = req.body.organizationId;
    

    try {
        const isPermitted = hasAccess(organizationId, req.userId);
        if (isPermitted) {
            const data = await getFile("Issues");

            const newIssue = {
                title,
                boardId,
                id : ++data.ISSUES_ID,
                status: 'new'
            }
    
            data.ISSUES.push(newIssue);
    
            await writeFilePromise(`${dbRouteBase}/Issues.json`, JSON.stringify(data, null, 2))
            res.status(200).json({
                message: `${title} issue added successfully!`
            })
        }

    } catch (err) {
        console.error(err)
    }
})


app.listen(3000);