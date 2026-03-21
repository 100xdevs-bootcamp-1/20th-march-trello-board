const express = require("express");
const jwt = require("jsonwebtoken");
const { authMiddleware } = require("./middleware")

let USERS_ID = 1;
let ORGANIZATION_ID = 1;
let BOARD_ID = 1;
let ISSUES_ID = 1;

const USERS = [];
const ORGANIZATIONS = [];
const BOARDS = [];
const ISSUES = [];

const app = express();
app.use(express.json());

// CREATE
app.post("/signup", (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    const userExists = USERS.find(u => u.username === username);
    if (userExists) {
        res.status(411).json({
            message: "User with this username already exists"
        })
        return;
    }

    USERS.push({
        username,
        password,
        id: USERS_ID++
    })

    res.json({
        message: "You have signed up successfully"
    })

})

app.post("/signin", (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    const userExists = USERS.find(u => u.username === username && u.password === password);
    if (!userExists) {
        res.status(403).json({
            message: "Incorrect credentials"
        })
        return
    }

    const token = jwt.sign({
        userId: userExists.id
    }, "attlasiationsupersecret123123password");
    // create a jwt for the user

    res.json({
        token
    })
})

// AUTHENTICATED ROUTE - MIDDLEWARE
app.post("/organization", authMiddleware, (req, res) => {
    const userId = req.userId;
    ORGANIZATIONS.push({
        id: ORGANIZATION_ID++,
        title: req.body.title,
        description: req.body.description,
        admin: userId,
        memberIds: []
    })

    res.json({
        message: "Org created",
        id: ORGANIZATION_ID - 1
    })
})

app.post("/add-member-to-organization", authMiddleware, (req, res) => {
    const userId = req.userId;
    const organizationId = req.body.organizationId;
    const memberUserUsername = req.body.memberUserUsername;

    const organization = ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization || organization.admin !== userId) {
        res.status(411).json({
            message: "Either this org doesnt exist or you are not an admin of this org"
        })
        return
    }

    const memberUser = USERS.find(u => u.username === memberUserUsername);

    if (!memberUser) {
        res.status(411).json({
            message: "No user with this username exists in our db"
        })
        return
    }

    organization.memberIds.push(memberUser.id);

    res.json({
        message: "New member added!"
    })
})

app.post("/board", authMiddleware,(req, res) => {
    let userId = req.userId;
    let organizationId = req.body.organizationId;
    let boardTitle = req.body.title;

    let organization = ORGANIZATIONS.find(org=>org.id===organizationId);
    if(!organization || organization.admin !==userId){
        res.status(404).json({
            message:"eighter the org does not exist or you are not the admin of the org"
        })
        return;
    }

    BOARDS.push({
        id:BOARD_ID++,
        title:boardTitle,
        organizationId:organizationId
    })

    res.status(201).json({
        message:"board is created!",
        id:BOARD_ID - 1
    })
})

app.post("/issue", authMiddleware,(req, res) => {
    let userId = req.userId;
    let boardId = req.body.boardId;
    let issueTitle = req.body.title;

    let board = BOARDS.find(board=>board.id===boardId);
    if(!board){
        res.status(404).json({
            message:"No board with this id exists in our db"
        })
        return;
    }

    ISSUES.push({
        id:ISSUES_ID++,
        title:issueTitle,
        boardId:board.id,
        status:"UP_NEXT"
    })

    res.status(201).json({
        message:"issue created",
        id:ISSUES_ID - 1
    })
})

//GET endpoints
app.get("/organization", authMiddleware, (req, res) => {
    const userId = req.userId;
    const organizationId = parseInt(req.query.organizationId); // "1"

    const organization = ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization || organization.admin !== userId) {
        res.status(411).json({
            message: "Either this org doesnt exist or you are not an admin of this org"
        })
        return
    }

    const { memberIds,...orgRest} = organization;

    res.json({
        organization: {
            ...orgRest,
            members: organization.memberIds.map(memberId => {
                const user = USERS.find(user => user.id === memberId);
                return {
                    id: user.id,
                    username: user.username
                }
            })
        }
    })
})

app.get("/boards",authMiddleware, (req, res) => {
    const userId = req.userId;
    const organizationId = parseInt(req.query.organizationId);

    const organization = ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization || organization.admin !== userId) {
        res.status(411).json({
            message: "Either this org doesnt exist or you are not an admin of this org"
        })
        return
    }

    const boards = BOARDS.filter(board=>board.organizationId===organization.id);

    res.status(200).json({
        boards
    })
})

app.get("/issues",authMiddleware, (req, res) => {
    const userId = req.userId;
    const boardId = parseInt(req.query.boardId);

    const board = BOARDS.find(board => board.id === boardId);

    if (!board) {
        res.status(411).json({
            message: "No board with this id exists in our db"
        })
        return
    }

    const issues = ISSUES.filter(issue=>issue.boardId===board.id);

    res.status(200).json({
        issues
    })
})

app.get("/members", authMiddleware,(req, res) => {
    const userId = req.userId;
    const organizationId = parseInt(req.query.organizationId);

    const organization = ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization || organization.admin !== userId) {
        res.status(411).json({
            message: "Either this org doesnt exist or you are not an admin of this org"
        })
        return
    }

    res.json({
        members: organization.memberIds.map(memberId => {
            const user = USERS.find(user => user.id === memberId);
            return {
                id: user.id,
                username: user.username
            }
        })
    })
})


// UPDATE
app.put("/issues", authMiddleware,(req, res) => {
    let userId = req.userId;
    let boardId = req.body.boardId;
    let beforeTitle = req.body.beforeTitle;
    let afterTitle = req.body.afterTitle;

    let board = BOARDS.find(board=>board.id===boardId);
    if(!board){
        res.status(404).json({
            message:"No board with this id exists in our db"
        })
        return;
    }

    let issue = ISSUES.find(issue=>issue.title===beforeTitle && issue.boardId === boardId)

    if(!issue){
        res.status(400).json({
            message:"No issue with this id and title exists in our db"
        })
        return
    }

    issue.title = afterTitle

    res.status(201).json({
        message:"issue updated",
        id:issue.id
    })
})

//DELETE -- FIND THE GBUG and fix it
app.delete("/members", authMiddleware, (req, res) => {
    const userId = req.userId;
    const organizationId = req.body.organizationId;
    const memberUserUsername = req.body.memberUserUsername;

    const organization = ORGANIZATIONS.find(org => org.id === organizationId);

    if (!organization || organization.admin !== userId) {
        res.status(411).json({
            message: "Either this org doesnt exist or you are not an admin of this org"
        })
        return
    }

    const memberUser = USERS.find(u => u.username === memberUserUsername);

    if (!memberUser) {
        res.status(411).json({
            message: "No user with this username exists in our db"
        })
        return
    }

    organization.memberIds = organization.memberIds.filter(id => id !== memberUser.id);

    res.json({
        message: "member deleted!"
    })
})

app.listen(3000);