// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

contract ArcPayRegistry {
    mapping(string => address) private _names;
    mapping(address => string) private _reverse;

    event NameRegistered(string indexed nameHash, string name, address indexed owner);
    event NameTransferred(string indexed nameHash, string name, address indexed from, address indexed to);
    event Payment(address indexed from, address indexed to, string name, uint256 amount);

    error NameTaken();
    error NameTooShort();
    error NameTooLong();
    error InvalidCharacter();
    error AlreadyHasName();
    error NotOwner();
    error NameNotFound();
    error PaymentFailed();

    modifier validName(string calldata name) {
        bytes memory b = bytes(name);
        if (b.length < 3) revert NameTooShort();
        if (b.length > 20) revert NameTooLong();
        for (uint i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            bool ok = (c >= 0x30 && c <= 0x39) || // 0-9
                       (c >= 0x61 && c <= 0x7A) || // a-z
                       (c == 0x5F);                 // _
            if (!ok) revert InvalidCharacter();
        }
        _;
    }

    function register(string calldata name) external validName(name) {
        if (_names[name] != address(0)) revert NameTaken();
        if (bytes(_reverse[msg.sender]).length > 0) revert AlreadyHasName();

        _names[name] = msg.sender;
        _reverse[msg.sender] = name;

        emit NameRegistered(name, name, msg.sender);
    }

    function transfer(string calldata name, address to) external {
        if (_names[name] != msg.sender) revert NotOwner();
        if (bytes(_reverse[to]).length > 0) revert AlreadyHasName();

        delete _reverse[msg.sender];
        _names[name] = to;
        _reverse[to] = name;

        emit NameTransferred(name, name, msg.sender, to);
    }

    function pay(string calldata name) external payable {
        address to = _names[name];
        if (to == address(0)) revert NameNotFound();
        (bool ok,) = to.call{value: msg.value}("");
        if (!ok) revert PaymentFailed();
        emit Payment(msg.sender, to, name, msg.value);
    }

    function resolve(string calldata name) external view returns (address) {
        return _names[name];
    }

    function reverseLookup(address addr) external view returns (string memory) {
        return _reverse[addr];
    }
}
