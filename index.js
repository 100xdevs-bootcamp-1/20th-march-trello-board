const express = require("express");
const jwt = require("jsonwebtoken");
const { authMiddleware } = require("./middleware")
const {JWT_SECRET} =  require("./config")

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
    }

    const token = jwt.sign({
        userId: userExists.id
    }, JWT_SECRET);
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
        members: [] 
    })

    res.json({
        message: "Org created",
        id: ORGANIZATION_ID - 1
    })
})

app.post("/add-member-to-organization", authMiddleware, (req, res) => {

    const userId = req.userId
    const organizationId = req.body.organizationId;
    const memberUserUsername = req.body.memberUserUsername

    const organization = ORGANIZATIONS.find(org => org.id === organizationId)

    if(!organization || organization.admin !== userId){
        res.json({
            message : "no such organization exist"
        })
    }

    const memberUser = USERS.find(u => u.username === memberUserUsername)

    if(!memberUser){
        res.json({
            message : "no such user exist"
        })
    }

    organization.members.push(memberUser.id);

    res.json({
        message : "New member added!"
    })

})



app.post("/board", authMiddleware,  (req, res) => {
    const userid = req.userId;
    const title = req.body.title;
    const organizationId= req.body.organizationId;

    const organization = ORGANIZATIONS.find(org => org.id === organizationId )
    
    if(!organization || organization.admin !== userid){
        res.json({
            message : "invalid organization"
        })
        return;
    }

    BOARDS.push({
        id : BOARD_ID++,
        title,
        organizationId
    })
    
    res.json({
        message : "board created!",
        id: BOARD_ID - 1 
    })
})


app.post("/issue", authMiddleware , (req, res) => {
    const userid = req.userId
    const boardId = req.body.boardId
    const issue = req.body.issue

    const board = BOARDS.find(board=> board.id === boardId)

    if(!board){
       res.json({
         message : "no such board exist"
       })
       return;
    }
    

    ISSUES.push({
        id : ISSUES_ID++,
        issue,
        boardId,
        Status : "UP_NEXT"
    })

    res.json({
        message : "issue created",
        id : ISSUES_ID - 1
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

    res.json({
        organization: {
            ...organization,
            members: organization.members.map(memberId => {
                const user = USERS.find(user => user.id === memberId);
                return {
                    id: user.id,
                    username: user.username
                }
            })
        }
    })
})


app.get("/boards", authMiddleware,  (req, res) => {

    const userid = req.userId
    const organizationid = parseInt(req.query.organizationid);

    const ogranizations = ORGANIZATIONS.find(org => org.id === organizationid)

    if(!ogranizations || ogranizations.admin!=userid){
        res.json({
            message : "no such org"
        })

        return
    }
    
    const baords = BOARDS.filter(board => board.organizationId === organization.id)

    res.json({
        baords
    })
    
})

app.get("/issues", authMiddleware ,  (req, res) => {
    const userid = req.userId;
    const boardId = parseInt(req.query.boardId);

    const board = BOARDS.find(board => board.id === boardId)

    if(!board){
        res.json({
            message : "no such board exist"
        }) 

        return;
    }
    
    const issues = ISSUES.filter(issue => issue.boardId===board.id )

    res.json({
        issues
    })
})

app.get("/members", authMiddleware , (req, res) => {
    const userid = req.userId
    const organizationid = parseInt(req.query.organizationid);

    const organization = ORGANIZATIONS.find(org => org.id === organizationid)

    if(!organization || organization.admin !==userid){
        res.json({
            message : "no such organization exist"
        })
        return;
    }
     res.json({
        members: organization.members.map(memberId => {
            const user = USERS.find(user => user.id === memberId);
            return {
                id: user.id,
                username: user.username
            }
        })
    })

})


// UPDATE
app.put("/issues", authMiddleware ,  (req, res) => {

    const userid = req.userId;
    const boardId = req.body.boardId;
    const beforeTitle = req.body.beforeTitle;
    const afterTitle = req.body.afterTitle

    const board = BOARDS.find(board => board.id === boardId)
    if(!board){
        res.json({
            message : "no such board exist"
        })
        return;
    }

    const issue = ISSUES.find(issue => issue.title === beforeTitle && issue.boardId === boardId)

    if(!issue){
        res.json({
            message : "no issue with id exists"
        })
    }

    issue.title = afterTitle

    res.json({
        message : "issue updated"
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

    organization.members = organization.members.filter(id => id!== memberUser.id);

    res.json({
        message: "member deleted!"
    })
})

app.listen(3000);