const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  const token=req.headers.authorization?.split(' ')[1] || req.headers['auth-token'];
  try {
    const decoded=jwt.verify(token,process.env.JWT_SECRET);
    const user=await User.collection.findOne({_id:new (require('mongoose').Types.ObjectId)(decoded.id)},{
      projection:{_id:1,email:1,name:1,role:1,sessionVersion:1}
    });
    if(!user || (user.sessionVersion||0)!==(decoded.version||0))throw Error();
    req.user=user;
    next();
  }catch{res.status(401).json({message:'Sign in again.'});}
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `User role '${req.user.role}' is not authorized to access this route` 
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
